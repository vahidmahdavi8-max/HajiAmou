import { useMemo, useRef, useState } from "react";
import { Star } from "lucide-react";
import { daysUntil, lastNDays, localDate } from "@/lib/meridian/dates";
import { draftLine } from "@/lib/meridian/generate";
import { LIBRARY } from "@/lib/meridian/library";
import { createMessageBankExport, parseMessageBankImport } from "@/lib/meridian/message-bank";
import { CATEGORY_LABEL, effectivePhase, examLabel, type CustomLine } from "@/lib/meridian/engine";
import { useMeridian } from "@/lib/meridian/store";
import type { Category, Phase } from "@/lib/meridian/types";
import { Area, Button, Toggle, cn } from "./ui";

const FILTERS = ["all", "saved", "mine", "tactical", "evidence", "perspective", "recovery", "humor"] as const;
type Filter = (typeof FILTERS)[number];

const FILTER_LABEL: Record<Filter, string> = {
  all: "All",
  saved: "Saved",
  mine: "Mine",
  tactical: "Tactical",
  evidence: "Method",
  perspective: "Perspective",
  recovery: "Recovery",
  humor: "Humor",
};

const TONE_CHOICES = [
  { id: "15", label: "Calm" },
  { id: "40", label: "Steady" },
  { id: "70", label: "Direct" },
  { id: "95", label: "Blunt" },
] as const;

const CATEGORY_CHOICES: Exclude<Category, "why">[] = [
  "tactical",
  "evidence",
  "perspective",
  "recovery",
  "humor",
];

export function Lines() {
  const whys = useMeridian((s) => s.whys);
  const addWhy = useMeridian((s) => s.addWhy);
  const removeWhy = useMeridian((s) => s.removeWhy);
  const custom = useMeridian((s) => s.custom);
  const addCustom = useMeridian((s) => s.addCustom);
  const updateCustom = useMeridian((s) => s.updateCustom);
  const removeCustom = useMeridian((s) => s.removeCustom);
  const favorites = useMeridian((s) => s.favorites);
  const toggleFavorite = useMeridian((s) => s.toggleFavorite);
  const hiddenIds = useMeridian((s) => s.hiddenIds);
  const hideLine = useMeridian((s) => s.hideLine);
  const unhide = useMeridian((s) => s.unhide);
  const aiEnabled = useMeridian((s) => s.aiEnabled);
  const patch = useMeridian((s) => s.patch);
  const tone = useMeridian((s) => s.tone);
  const noNonsense = useMeridian((s) => s.noNonsense);
  const exam = useMeridian((s) => s.exam);
  const examCustom = useMeridian((s) => s.examCustom);
  const specialty = useMeridian((s) => s.specialty);
  const examDate = useMeridian((s) => s.examDate);
  const examWeek = useMeridian((s) => s.examWeek);
  const logs = useMeridian((s) => s.logs);
  const focus = useMeridian((s) => s.focus);

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(24);
  const [whyText, setWhyText] = useState("");
  const [draftText, setDraftText] = useState("");
  const [draftCategory, setDraftCategory] = useState<Exclude<Category, "why">>("tactical");
  const [draftTone, setDraftTone] = useState("40");
  const [draftShort, setDraftShort] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPending, setAiPending] = useState(false);
  const [bankStatus, setBankStatus] = useState<string | null>(null);
  const [bankError, setBankError] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const lastDraft = useRef(0);

  const rows = useMemo(() => {
    const library = LIBRARY.filter((item) => !hiddenIds.includes(item.id)).map((item) => ({
      id: item.id,
      text: item.text,
      category: item.category as Category,
      mine: false,
    }));
    const mine = custom.map((item) => ({
      id: item.id,
      text: item.text,
      category: item.category as Category,
      mine: true,
    }));
    const q = query.trim().toLowerCase();
    return [...library, ...mine].filter((item) => {
      if (q && !item.text.toLowerCase().includes(q)) return false;
      if (filter === "saved") return favorites.includes(item.id);
      if (filter === "mine") return item.mine;
      if (filter === "all") return true;
      return item.category === filter;
    });
  }, [custom, favorites, filter, hiddenIds, query]);

  function exportMessageBank() {
    const bank = createMessageBankExport(LIBRARY, custom, whys);
    const blob = new Blob([JSON.stringify(bank, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `meridian-message-bank-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBankError(null);
    setBankStatus(`Exported ${bank.library.length + bank.custom.length} messages and ${bank.reasons.length} personal reasons.`);
  }

  async function importMessageBank(file: File | undefined) {
    if (!file) return;
    setBankError(null);
    setBankStatus(null);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Message-bank files must be 5 MB or smaller.");
      const parsed = parseMessageBankImport(await file.text());
      const existingLines = new Set([...LIBRARY.map((item) => item.text), ...custom.map((item) => item.text)].map((text) => text.trim().toLocaleLowerCase()));
      const newLines = parsed.custom.filter((item) => {
        const key = item.text.trim().toLocaleLowerCase();
        if (existingLines.has(key)) return false;
        existingLines.add(key);
        return true;
      });
      const existingReasons = new Set(whys.map((item) => item.text.trim().toLocaleLowerCase()));
      const newReasons = parsed.reasons.filter((item) => {
        const key = item.trim().toLocaleLowerCase();
        if (existingReasons.has(key)) return false;
        existingReasons.add(key);
        return true;
      });
      newLines.forEach((item) => addCustom(item));
      newReasons.forEach((item) => addWhy(item));
      setBankStatus(`Imported ${newLines.length} new messages and ${newReasons.length} reasons. ${parsed.custom.length - newLines.length + parsed.reasons.length - newReasons.length} duplicates skipped. Your existing bank was kept.`);
    } catch (error) {
      setBankError(error instanceof Error ? error.message : "Could not import this message bank.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  function saveWhy() {
    addWhy(whyText);
    setWhyText("");
  }

  function saveComposer() {
    const text = draftText.trim();
    if (!text) return;
    const line: Omit<CustomLine, "id"> = {
      text,
      category: draftCategory,
      phases: [] as Phase[],
      tone: Number(draftTone),
      short: draftShort,
    };
    if (editing) updateCustom(editing, line);
    else addCustom(line);
    setDraftText("");
    setEditing(null);
    setDraftShort(false);
  }

  function beginEdit(id: string) {
    const line = custom.find((item) => item.id === id);
    if (!line) return;
    setEditing(id);
    setDraftText(line.text);
    setDraftCategory(line.category);
    setDraftTone(String(line.tone));
    setDraftShort(line.short);
  }

  async function onDraft() {
    if (aiPending) return;
    if (Date.now() - lastDraft.current < 8000) {
      setAiError("Wait a moment before another draft.");
      return;
    }
    lastDraft.current = Date.now();
    setAiPending(true);
    setAiError(null);
    setAiText(null);
    const today = localDate();
    const days = daysUntil(examDate);
    try {
      const result = await draftLine({
        data: {
          examLabel: examLabel(exam, examCustom),
          specialty,
          phase: effectivePhase(days, examWeek),
          daysLeft: Math.max(0, days),
          tone,
          noNonsense,
          logs: logs.filter((entry) => lastNDays(7).includes(entry.date)),
          focus: focus[today] ? [...focus[today]] : [],
        },
      });
      if (!result.ok) setAiError(result.error);
      else setAiText(result.text);
    } catch {
      setAiError("Could not draft a line. The library is still here.");
    } finally {
      setAiPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3 rounded-card border border-line bg-elev p-4">
        <h2 className="font-serif text-2xl tracking-tight">Message bank backup</h2>
        <p className="text-sm text-muted">Export the built-in library, your own messages, and your personal reasons. Import merges new entries without replacing your existing bank. Duplicate text is skipped.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportMessageBank}>Export message bank</Button>
          <Button variant="outline" onClick={() => importRef.current?.click()}>Import message bank</Button>
        </div>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          aria-label="Choose message bank JSON file"
          className="sr-only"
          onChange={(event) => void importMessageBank(event.target.files?.[0])}
        />
        {bankStatus ? <p role="status" className="text-sm text-muted">{bankStatus}</p> : null}
        {bankError ? <p role="alert" className="text-sm text-warn">{bankError}</p> : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-2xl tracking-tight">Your reasons</h2>
        <p className="text-sm text-muted">Written by you. Meridian brings one back when it fits, and does not rewrite it.</p>
        <textarea
          value={whyText}
          onChange={(event) => setWhyText(event.target.value)}
          placeholder="Why this exam, plainly"
          className="min-h-24 rounded-control border border-line bg-elev px-3 py-3 text-base outline-none"
        />
        <Button variant="outline" onClick={saveWhy} disabled={!whyText.trim()}>
          Add
        </Button>
        <ul className="flex flex-col gap-3">
          {whys.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 rounded-card bg-elev p-4">
              <p>{item.text}</p>
              <button type="button" className="press shrink-0 text-sm text-muted" onClick={() => removeWhy(item.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-2xl tracking-tight">Library</h2>
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setShown(24);
          }}
          placeholder="Search lines"
          aria-label="Search lines"
          className="h-11 rounded-control border border-line bg-elev px-3 text-base outline-none"
        />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={filter === item}
              onClick={() => {
                setFilter(item);
                setShown(24);
              }}
              className={cn(
                "press min-h-10 rounded-full border border-line px-3 text-sm",
                filter === item ? "bg-accent text-accent-fg" : "text-muted",
              )}
            >
              {FILTER_LABEL[item]}
            </button>
          ))}
        </div>
        <ul className="flex flex-col">
          {rows.slice(0, shown).map((item) => (
            <li key={item.id} className="flex gap-3 border-b border-line py-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">{item.mine ? "Yours" : CATEGORY_LABEL[item.category]}</p>
                <p className="mt-1">{item.text}</p>
                <div className="mt-2 flex gap-3 text-sm text-muted">
                  {item.mine ? (
                    <>
                      <button type="button" className="press" onClick={() => beginEdit(item.id)}>
                        Edit
                      </button>
                      <button type="button" className="press" onClick={() => removeCustom(item.id)}>
                        Delete
                      </button>
                    </>
                  ) : (
                    <button type="button" className="press" onClick={() => hideLine(item.id)}>
                      Hide
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label={favorites.includes(item.id) ? "Unsave line" : "Save line"}
                onClick={() => toggleFavorite(item.id)}
                className="press grid size-11 shrink-0 place-items-center"
              >
                <Star
                  className={cn("size-5", favorites.includes(item.id) ? "fill-accent text-accent" : "text-muted")}
                  strokeWidth={1.5}
                />
              </button>
            </li>
          ))}
        </ul>
        {rows.length > shown ? (
          <Button variant="ghost" onClick={() => setShown((count) => count + 24)}>
            More
          </Button>
        ) : null}
        {rows.length === 0 ? <p className="text-sm text-muted">Nothing in this filter.</p> : null}
        {hiddenIds.length > 0 ? (
          <button type="button" className="press self-start text-sm text-muted" onClick={() => hiddenIds.forEach(unhide)}>
            Restore {hiddenIds.length} hidden
          </button>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-2xl tracking-tight">{editing ? "Edit a line" : "Your own line"}</h2>
        <Area label="Text" value={draftText} onChange={(event) => setDraftText(event.target.value)} />
        <label className="flex flex-col gap-2 text-sm text-muted">
          Category
          <select
            value={draftCategory}
            onChange={(event) => setDraftCategory(event.target.value as Exclude<Category, "why">)}
            className="h-11 rounded-control border border-line bg-elev px-3 text-base text-fg"
          >
            {CATEGORY_CHOICES.map((item) => (
              <option key={item} value={item}>
                {CATEGORY_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-4 gap-1 rounded-control bg-inset p-1">
          {TONE_CHOICES.map((choice) => (
            <button
              key={choice.id}
              type="button"
              aria-pressed={draftTone === choice.id}
              onClick={() => setDraftTone(choice.id)}
              className={cn(
                "press min-h-10 rounded-[0.6rem] text-sm",
                draftTone === choice.id ? "bg-elev text-fg" : "text-muted",
              )}
            >
              {choice.label}
            </button>
          ))}
        </div>
        <Toggle label="Short enough for no-nonsense" checked={draftShort} onCheckedChange={setDraftShort} />
        <div className="flex gap-2">
          <Button onClick={saveComposer} disabled={!draftText.trim()}>
            {editing ? "Update" : "Save line"}
          </Button>
          {editing ? (
            <Button
              variant="ghost"
              onClick={() => {
                setEditing(null);
                setDraftText("");
              }}
            >
              Cancel
            </Button>
          ) : null}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-2xl tracking-tight">Draft from the log</h2>
        <Toggle
          label="Allow a draft"
          hint="Nothing is sent until you tap Draft. The line is not saved unless you keep it."
          checked={aiEnabled}
          onCheckedChange={(value) => patch({ aiEnabled: value })}
        />
        {aiEnabled ? (
          <>
            <Button variant="outline" onClick={onDraft} disabled={aiPending}>
              {aiPending ? "Drafting" : "Draft a line"}
            </Button>
            {aiError ? <p className="text-sm text-warn">{aiError}</p> : null}
            {aiText ? (
              <div className="rounded-card bg-elev p-4">
                <p>{aiText}</p>
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={() => {
                    setDraftText(aiText);
                    setDraftShort(noNonsense || aiText.length < 80);
                    setAiText(null);
                  }}
                >
                  Keep it
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  );
}
