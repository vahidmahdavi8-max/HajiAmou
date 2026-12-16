import { DailyTaskSettings } from "./tasks";
import { useEffect, useState } from "react";
import { formatClock } from "@/lib/meridian/dates";
import { CATEGORY_LABEL, EXAM_OPTIONS, sampleLine, type PickInput } from "@/lib/meridian/engine";
import { effectiveEnd, spreadTimes } from "@/lib/meridian/schedule";
import { useMeridian } from "@/lib/meridian/store";
import type { Category, ExamId, ScheduleMode } from "@/lib/meridian/types";
import { Button, Field, Section, Segmented, Toggle, ToneSlider } from "./ui";

const CATEGORIES: Category[] = ["tactical", "evidence", "perspective", "why", "recovery", "humor"];

export function Plan() {
  const exam = useMeridian((s) => s.exam);
  const examCustom = useMeridian((s) => s.examCustom);
  const specialty = useMeridian((s) => s.specialty);
  const examDate = useMeridian((s) => s.examDate);
  const theme = useMeridian((s) => s.theme);
  const tone = useMeridian((s) => s.tone);
  const noNonsense = useMeridian((s) => s.noNonsense);
  const streakEnabled = useMeridian((s) => s.streakEnabled);
  const perDay = useMeridian((s) => s.perDay);
  const windowStart = useMeridian((s) => s.windowStart);
  const windowEnd = useMeridian((s) => s.windowEnd);
  const scheduleMode = useMeridian((s) => s.scheduleMode);
  const fixedTimes = useMeridian((s) => s.fixedTimes);
  const pausedUntil = useMeridian((s) => s.pausedUntil);
  const examWeek = useMeridian((s) => s.examWeek);
  const categories = useMeridian((s) => s.categories);
  const patch = useMeridian((s) => s.patch);
  const pauseToday = useMeridian((s) => s.pauseToday);
  const resume = useMeridian((s) => s.resume);
  const reshuffle = useMeridian((s) => s.reshuffle);
  const exportJson = useMeridian((s) => s.exportJson);
  const importJson = useMeridian((s) => s.importJson);
  const resetAll = useMeridian((s) => s.resetAll);
  const history = useMeridian((s) => s.history);
  const whys = useMeridian((s) => s.whys);
  const custom = useMeridian((s) => s.custom);
  const hiddenIds = useMeridian((s) => s.hiddenIds);
  const lastCategory = useMeridian((s) => s.lastCategory);
  const salt = useMeridian((s) => s.salt);

  const [notice, setNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [permission, setPermission] = useState<string>("unknown");
  const [native, setNative] = useState(false);
  const [exact, setExact] = useState<string>("unavailable");
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let alive = true;
    void import("@/lib/meridian/native-notifications").then(async (mod) => {
      const status = await mod.notificationStatus();
      if (!alive) return;
      setNative(status.native);
      setPermission(status.permission);
      setExact(status.exact);
      setPending(status.pending);
    });
    return () => {
      alive = false;
    };
  }, []);

  const end = effectiveEnd(windowStart, windowEnd, examWeek);
  const windowInvalid = windowEnd <= windowStart;

  function setMode(mode: ScheduleMode) {
    if (mode === "fixed" && fixedTimes.length < perDay) {
      patch({ scheduleMode: mode, fixedTimes: spreadTimes(windowStart, end, perDay) });
      return;
    }
    patch({ scheduleMode: mode });
  }

  function setCount(next: number) {
    const count = Math.max(1, Math.min(10, next));
    patch({
      perDay: count,
      fixedTimes: scheduleMode === "fixed" ? spreadTimes(windowStart, end, count) : fixedTimes,
    });
  }

  function exportBackup() {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "meridian-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function onImport(file: File) {
    const text = await file.text();
    const error = importJson(text);
    setNotice(error ?? "Backup restored on this device.");
  }

  async function allowNotifications() {
    const mod = await import("@/lib/meridian/native-notifications");
    const result = await mod.enableNotifications();
    setNative(mod.isNativeApp());
    setPermission(result.permission);
    setExact(result.exact ? "granted" : mod.isNativeApp() ? "denied" : "unavailable");
    const status = await mod.notificationStatus();
    setPending(status.pending);
    setExact(status.exact);
  }

  const previewInput: PickInput = {
    exam,
    phase: examWeek ? "final" : "build",
    tone,
    noNonsense,
    categories,
    history,
    whys,
    custom,
    hiddenIds,
    lastCategory,
    specialty,
    examName: exam === "other" ? examCustom || "Your exam" : EXAM_OPTIONS.find((item) => item.id === exam)?.label ?? "Your exam",
    daysLeft: 120,
    salt,
  };

  return (
    <div className="flex flex-col">
      <Section title="Exam">
        <label className="flex flex-col gap-2">
          <span className="text-sm text-muted">Which exam</span>
          <select
            value={exam}
            onChange={(event) => patch({ exam: event.target.value as ExamId, setupDismissed: true })}
            className="h-11 rounded-control border border-line bg-elev px-3 text-base"
          >
            {EXAM_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {exam === "other" ? (
          <Field
            label="Name"
            value={examCustom}
            onChange={(event) => patch({ examCustom: event.target.value, setupDismissed: true })}
          />
        ) : null}
        <Field
          label="Specialty you are aiming at"
          value={specialty}
          placeholder="Optional"
          onChange={(event) => patch({ specialty: event.target.value, setupDismissed: true })}
        />
        <Field
          label="Exam date"
          type="date"
          value={examDate}
          onChange={(event) => patch({ examDate: event.target.value, setupDismissed: true })}
        />
      </Section>

      <DailyTaskSettings />

      <Section title="Tone">
        <ToneSlider value={tone} onChange={(value) => patch({ tone: value })} />
        <Toggle
          label="No-nonsense"
          hint="Only the short lines. The slider still chooses how blunt they are."
          checked={noNonsense}
          onCheckedChange={(value) => patch({ noNonsense: value })}
        />
        <p className="rounded-card bg-elev p-4 font-serif text-xl leading-snug">{sampleLine(previewInput)}</p>
        <Toggle
          label="Streak"
          hint="Off unless you want a count of days you marked a line done."
          checked={streakEnabled}
          onCheckedChange={(value) => patch({ streakEnabled: value })}
        />
        <Segmented
          label="Appearance"
          value={theme}
          onChange={(value) => patch({ theme: value })}
          options={[
            { id: "dark", label: "Dark" },
            { id: "light", label: "Light" },
          ]}
        />
      </Section>

      <Section title="Schedule">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm">Lines per day</p>
            <p className="text-sm text-muted">Between 1 and 10, inside the window.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="size-11 px-0" onClick={() => setCount(perDay - 1)} aria-label="Fewer lines">
              −
            </Button>
            <span className="w-6 text-center tabular-nums">{perDay}</span>
            <Button variant="outline" className="size-11 px-0" onClick={() => setCount(perDay + 1)} aria-label="More lines">
              +
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="From" type="time" value={windowStart} onChange={(event) => patch({ windowStart: event.target.value })} />
          <Field label="Until" type="time" value={windowEnd} onChange={(event) => patch({ windowEnd: event.target.value })} />
        </div>
        {windowInvalid ? <p className="text-sm text-warn">The window has to end after it starts.</p> : null}
        {examWeek ? <p className="text-sm text-muted">Exam week ends the window at {end}.</p> : null}
        <Segmented
          label="Timing"
          value={scheduleMode}
          onChange={setMode}
          options={[
            { id: "random", label: "Spread through the day" },
            { id: "fixed", label: "Fixed times" },
          ]}
        />
        {scheduleMode === "fixed" ? (
          <div className="flex flex-col gap-2">
            {fixedTimes.slice(0, perDay).map((time, index) => (
              <Field
                key={index}
                label={`Line ${index + 1}`}
                type="time"
                value={time}
                onChange={(event) => {
                  const next = [...fixedTimes];
                  next[index] = event.target.value;
                  patch({ fixedTimes: next });
                }}
              />
            ))}
          </div>
        ) : (
          <Button variant="ghost" className="self-start px-0" onClick={reshuffle}>
            Reshuffle today's times
          </Button>
        )}
        <Toggle
          label="Exam week mode"
          hint="Quieter window, and the final-stretch mix of lines."
          checked={examWeek}
          onCheckedChange={(value) => patch({ examWeek: value })}
        />
        {pausedUntil && Date.parse(pausedUntil) > Date.now() ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">Paused until {formatClock(new Date(pausedUntil))}.</p>
            <Button variant="outline" onClick={resume}>
              Resume
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={pauseToday}>
            Pause until tomorrow
          </Button>
        )}
        <div className="flex flex-col gap-1 border-t border-line pt-4">
          {CATEGORIES.map((category) => (
            <Toggle
              key={category}
              label={CATEGORY_LABEL[category]}
              checked={categories[category]}
              onCheckedChange={(value) => patch({ categories: { ...categories, [category]: value } })}
            />
          ))}
        </div>
      </Section>

      <Section title="Notifications">
        {native ? (
          <p className="text-sm text-muted">
            Lines are scheduled on this phone. They still fire if Meridian is closed, swiped away, or the screen is locked.
            After a restart, Android restores the alarms that were already set. Opening the app refreshes the next three weeks.
          </p>
        ) : (
          <p className="text-sm text-muted">
            On the phone app, lines are scheduled with Android even when Meridian is closed. In this browser, a banner can only
            appear while the page is open.
          </p>
        )}
        <Button variant="outline" onClick={() => void allowNotifications()}>
          {permission === "granted" ? "Notifications allowed" : "Allow notifications"}
        </Button>
        {native && permission === "granted" ? (
          <p className="text-sm text-muted">{pending} lines waiting on this device.</p>
        ) : null}
        {native && exact === "denied" ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">
              Exact alarms are off, so Android may deliver a line late while the phone is idle. Allow alarms and reminders for
              Meridian if you want them on time.
            </p>
            <Button
              variant="outline"
              onClick={() => void import("@/lib/meridian/native-notifications").then((mod) => mod.openExactAlarmSettings())}
            >
              Alarms and reminders
            </Button>
          </div>
        ) : null}
        {native ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">
              Some phones, including Samsung, delay alarms until the app is set to Unrestricted battery. Meridian does not run a
              background service.
            </p>
            <Button
              variant="outline"
              onClick={() => void import("@/lib/meridian/native-notifications").then((mod) => mod.openBatterySettings())}
            >
              Battery settings
            </Button>
          </div>
        ) : null}
      </Section>

      <Section title="Backup">
        <p className="text-sm text-muted">A file on this device. Nothing is uploaded.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportBackup}>
            Export
          </Button>
          <label className="press inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line bg-elev px-4 text-sm">
            Import
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onImport(file);
                event.target.value = "";
              }}
            />
          </label>
        </div>
        {notice ? <p className="text-sm text-muted">{notice}</p> : null}
        {confirmReset ? (
          <div className="flex gap-2">
            <Button variant="danger" onClick={resetAll}>
              Erase this device
            </Button>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button variant="ghost" className="self-start px-0 text-warn" onClick={() => setConfirmReset(true)}>
            Reset
          </Button>
        )}
      </Section>
    </div>
  );
}
