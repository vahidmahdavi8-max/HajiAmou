import { DailyChecklist } from "./tasks";
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { daysUntil, formatClock, formatLong, lastNDays, localDate, weekdayShort } from "@/lib/meridian/dates";
import { CATEGORY_LABEL, PHASE_META, effectivePhase, examLabel, phaseFor } from "@/lib/meridian/engine";
import { daySlots } from "@/lib/meridian/schedule";
import { useMeridian } from "@/lib/meridian/store";
import { Button, cn } from "./ui";
import { WeekChart } from "./week-chart";

function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 20000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function Today({ onPlan }: { onPlan: () => void }) {
  const now = useNow();
  const exam = useMeridian((s) => s.exam);
  const examCustom = useMeridian((s) => s.examCustom);
  const specialty = useMeridian((s) => s.specialty);
  const examDate = useMeridian((s) => s.examDate);
  const setupDismissed = useMeridian((s) => s.setupDismissed);
  const dismissSetup = useMeridian((s) => s.dismissSetup);
  const examWeek = useMeridian((s) => s.examWeek);
  const active = useMeridian((s) => s.active);
  const followUp = useMeridian((s) => s.followUp);
  const favorites = useMeridian((s) => s.favorites);
  const toggleFavorite = useMeridian((s) => s.toggleFavorite);
  const showOne = useMeridian((s) => s.showOne);
  const respond = useMeridian((s) => s.respond);
  const dismissFollowUp = useMeridian((s) => s.dismissFollowUp);
  const shrinkTask = useMeridian((s) => s.shrinkTask);
  const block25 = useMeridian((s) => s.block25);
  const pauseToday = useMeridian((s) => s.pauseToday);
  const pausedUntil = useMeridian((s) => s.pausedUntil);
  const snoozeUntil = useMeridian((s) => s.snoozeUntil);
  const resume = useMeridian((s) => s.resume);
  const perDay = useMeridian((s) => s.perDay);
  const windowStart = useMeridian((s) => s.windowStart);
  const windowEnd = useMeridian((s) => s.windowEnd);
  const scheduleMode = useMeridian((s) => s.scheduleMode);
  const fixedTimes = useMeridian((s) => s.fixedTimes);
  const salt = useMeridian((s) => s.salt);
  const delivered = useMeridian((s) => s.delivered);
  const focus = useMeridian((s) => s.focus);
  const setFocus = useMeridian((s) => s.setFocus);
  const logs = useMeridian((s) => s.logs);
  const saveLog = useMeridian((s) => s.saveLog);
  const streakEnabled = useMeridian((s) => s.streakEnabled);
  const streak = useMeridian((s) => s.streak);

  const today = now ? localDate(now) : null;
  const days = now ? daysUntil(examDate, now) : null;
  const phase = days == null ? null : effectivePhase(days, examWeek);
  const naturalPhase = days == null ? null : phaseFor(days);
  const name = examLabel(exam, examCustom);
  const focusItems = (today && focus[today]) || ["", "", ""];

  const [hours, setHours] = useState("");
  const [questions, setQuestions] = useState("");
  const [correct, setCorrect] = useState("");
  const [topics, setTopics] = useState("");
  const [logError, setLogError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!today) return;
    const existing = useMeridian.getState().logs.find((item) => item.date === today);
    setHours(existing ? String(existing.hours) : "");
    setQuestions(existing ? String(existing.questions) : "");
    setCorrect(existing ? String(existing.correct) : "");
    setTopics(existing ? existing.topics.join(", ") : "");
    setSaved(false);
  }, [today]);

  let status = "Scheduling the day.";
  if (now && pausedUntil && Date.parse(pausedUntil) > now.getTime()) {
    status = `Paused until ${formatClock(new Date(pausedUntil))}.`;
  } else if (now && snoozeUntil && Date.parse(snoozeUntil) > now.getTime()) {
    status = `Back at ${formatClock(new Date(snoozeUntil))}.`;
  } else if (now) {
    const slots = daySlots({
      date: now,
      perDay,
      start: windowStart,
      end: windowEnd,
      mode: scheduleMode,
      fixedTimes,
      salt,
      examWeek,
    });
    const next = slots.find((slot) => slot.at.getTime() > now.getTime() && !delivered.includes(slot.id));
    const done = slots.filter((slot) => delivered.includes(slot.id)).length;
    status = next
      ? `Next line at ${formatClock(next.at)}. ${done} of ${slots.length} sent.`
      : slots.length
        ? "That is the last line for today."
        : "The window is closed. Open it in Plan.";
  }

  const week = lastNDays(7, now ?? new Date()).map((date) => ({
    label: weekdayShort(date),
    questions: logs.find((item) => item.date === date)?.questions ?? 0,
  }));

  function writeFocus(index: number, value: string) {
    if (!today) return;
    const next = [...focusItems] as [string, string, string];
    next[index] = value;
    setFocus(today, next);
  }

  function respondWith(response: "done" | "later" | "struggling") {
    void import("@/lib/meridian/native-notifications").then((mod) =>
      mod.hapticTap(response === "done" ? "medium" : "light"),
    );
    respond(response);
  }

  function onSaveLog() {
    if (!today) return;
    const h = hours.trim() === "" ? 0 : Number(hours);
    const q = questions.trim() === "" ? 0 : Number(questions);
    const c = correct.trim() === "" ? 0 : Number(correct);
    if (!Number.isFinite(h) || h < 0 || h > 18) {
      setLogError("Hours should be between 0 and 18.");
      setSaved(false);
      return;
    }
    if (!Number.isInteger(q) || q < 0 || q > 500) {
      setLogError("Questions should be a whole number up to 500.");
      setSaved(false);
      return;
    }
    if (!Number.isInteger(c) || c < 0 || c > q) {
      setLogError("Correct answers cannot exceed the questions you did.");
      setSaved(false);
      return;
    }
    if (h === 0 && q === 0) {
      setLogError("Add hours or a question count.");
      setSaved(false);
      return;
    }
    saveLog({
      date: today,
      hours: Math.round(h * 10) / 10,
      questions: q,
      correct: c,
      topics: topics
        .split(",")
        .map((topic) => topic.trim())
        .filter(Boolean)
        .slice(0, 6),
    });
    setLogError(null);
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-10">
      {!setupDismissed ? (
        <section className="rounded-card border border-line bg-elev p-5">
          <p className="text-sm text-muted">Starting point</p>
          <p className="mt-2">
            {name}
            {today ? ` · ${formatLong(examDate)}` : ""}
            {specialty ? ` · ${specialty}` : ""}
          </p>
          <p className="mt-2 text-sm text-muted">Change the exam, the date, or the specialty whenever you want.</p>
          <div className="mt-4 flex gap-2">
            <Button onClick={dismissSetup}>Keep this</Button>
            <Button variant="outline" onClick={onPlan}>
              Change
            </Button>
          </div>
        </section>
      ) : null}

      <DailyChecklist />
      <section>
        <p className="text-sm text-muted">{phase ? PHASE_META[phase].label : "Today"}</p>
        <div className="mt-3 min-h-[4.5rem]">
          {days == null ? (
            <p className="num text-faint">—</p>
          ) : days > 0 ? (
            <p className="num">{days}</p>
          ) : (
            <p className="word-day">{days === 0 ? "Exam day" : "Past the date"}</p>
          )}
        </div>
        <p className="mt-3 text-muted">{days != null && days > 0 ? `days until ${name}` : name}</p>
        {phase ? (
          <p className="mt-2 max-w-sm text-sm text-muted">
            {PHASE_META[phase].note}
            {examWeek && naturalPhase !== "final" ? " Exam week mode is on." : ""}
          </p>
        ) : null}
        {streakEnabled && streak > 0 ? (
          <p className="mt-2 text-sm text-muted">
            {streak} day{streak === 1 ? "" : "s"} logged
          </p>
        ) : null}
      </section>

      <section className="rise rounded-card bg-elev p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-muted">{active ? CATEGORY_LABEL[active.category] : "Next line"}</p>
          {active ? (
            <button
              type="button"
              aria-label={favorites.includes(active.messageId) ? "Unsave line" : "Save line"}
              onClick={() => toggleFavorite(active.messageId)}
              className="press grid size-11 place-items-center"
            >
              <Star
                className={cn("size-5", favorites.includes(active.messageId) ? "fill-accent text-accent" : "text-muted")}
                strokeWidth={1.5}
              />
            </button>
          ) : null}
        </div>
        <p className="mt-2 font-serif text-2xl leading-snug tracking-tight">{active?.text ?? status}</p>
        {(pausedUntil && now && Date.parse(pausedUntil) > now.getTime()) ||
        (snoozeUntil && now && Date.parse(snoozeUntil) > now.getTime()) ? (
          <Button className="mt-5" variant="outline" onClick={resume}>
            Resume
          </Button>
        ) : null}
        {active ? (
          <div className="mt-5 grid grid-cols-3 gap-2">
            <Button onClick={() => respondWith("done")}>Done</Button>
            <Button variant="outline" onClick={() => respondWith("later")}>
              Later
            </Button>
            <Button variant="outline" onClick={() => respondWith("struggling")}>
              Struggling
            </Button>
          </div>
        ) : (
          <Button className="mt-5" variant="outline" onClick={showOne}>
            Show a line now
          </Button>
        )}
        {followUp ? (
          <div className="mt-5 border-t border-line pt-5">
            <p>{followUp.text}</p>
            <div className="mt-4 flex flex-col gap-2">
              <Button variant="outline" onClick={shrinkTask}>
                Make it smaller
              </Button>
              <Button variant="outline" onClick={block25}>
                25-minute block
              </Button>
              <Button variant="outline" onClick={pauseToday}>
                Stop for the night
              </Button>
              <Button variant="ghost" onClick={dismissFollowUp}>
                Dismiss
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-2xl tracking-tight">Today's focus</h2>
        <p className="text-sm text-muted">One to three things. Specific enough to start.</p>
        {[0, 1, 2].map((index) => (
          <input
            key={index}
            value={focusItems[index] ?? ""}
            onChange={(event) => writeFocus(index, event.target.value)}
            placeholder={index === 0 ? "First priority" : "Optional"}
            aria-label={`Priority ${index + 1}`}
            className="h-11 rounded-control border border-line bg-elev px-3 text-base outline-none"
          />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-2xl tracking-tight">Log</h2>
        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-2 text-sm text-muted">
            Hours
            <input
              inputMode="decimal"
              value={hours}
              onChange={(event) => setHours(event.target.value)}
              className="h-11 rounded-control border border-line bg-elev px-3 text-base text-fg outline-none"
            />
          </label>
          <label className="flex flex-col gap-2 text-sm text-muted">
            Questions
            <input
              inputMode="numeric"
              value={questions}
              onChange={(event) => setQuestions(event.target.value)}
              className="h-11 rounded-control border border-line bg-elev px-3 text-base text-fg outline-none"
            />
          </label>
          <label className="flex flex-col gap-2 text-sm text-muted">
            Correct
            <input
              inputMode="numeric"
              value={correct}
              onChange={(event) => setCorrect(event.target.value)}
              className="h-11 rounded-control border border-line bg-elev px-3 text-base text-fg outline-none"
            />
          </label>
        </div>
        <label className="flex flex-col gap-2 text-sm text-muted">
          Weak topics
          <input
            value={topics}
            onChange={(event) => setTopics(event.target.value)}
            placeholder="Cardiology, biostats"
            className="h-11 rounded-control border border-line bg-elev px-3 text-base text-fg outline-none"
          />
        </label>
        {logError ? <p className="text-sm text-warn">{logError}</p> : null}
        {saved ? <p className="text-sm text-muted">Saved on this device.</p> : null}
        <Button variant="outline" onClick={onSaveLog} disabled={!today}>
          Save log
        </Button>
      </section>

      <section>
        <h2 className="mb-2 font-serif text-2xl tracking-tight">This week</h2>
        <p className="mb-2 text-sm text-muted">Questions logged.</p>
        {today ? <WeekChart rows={week} /> : <div className="h-40" />}
      </section>
    </div>
  );
}
