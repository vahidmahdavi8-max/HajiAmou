import { useEffect, useState } from "react";
import { localDate } from "@/lib/meridian/dates";
import { pickMessage } from "@/lib/meridian/engine";
import { paceFor } from "@/lib/meridian/pace";
import { pickContext, useMeridian } from "@/lib/meridian/store";
import { Button, Field, Section } from "./ui";

const STATUS = { done: "All done for today.", ontrack: "On pace.", behind: "A little behind.", far: "Well behind. Shrink the next step." };

export function DailyChecklist() {
  const s = useMeridian();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(t);
  }, []);
  if (s.dailyTasks.length === 0) return null;
  const day = localDate(now);
  const doneIds = s.doneByDate[day] ?? [];
  const p = paceFor(s.dailyTasks, doneIds, now, s.windowStart, s.windowEnd);
  const line = pickMessage({ ...pickContext(s, now), pace: p.pace, salt: `${s.salt}:${p.done}:${p.pace}` });
  const toggle = (id: string) =>
    s.patch({ doneByDate: { ...s.doneByDate, [day]: doneIds.includes(id) ? doneIds.filter((x) => x !== id) : [...doneIds, id] } });
  return (
    <section className="rounded-card border border-line bg-elev p-5">
      <h2 className="font-serif text-2xl">Today’s tasks</h2>
      {!p.windowValid ? <p role="status">Set an end time after the start time to enable progress expectations.</p> : null}
      <p>{p.done} of {p.total} done, {p.expected} expected by now. {STATUS[p.pace]}</p>
      {s.dailyTasks.map((t) => (
        <label key={t.id} className="flex items-center gap-3 py-3">
          <input type="checkbox" className="size-5" checked={doneIds.includes(t.id)} onChange={() => toggle(t.id)} />
          <span>{t.title}</span>
        </label>
      ))}
      {line && <p className="font-serif text-lg">{line.text}</p>}
    </section>
  );
}

export function DailyTaskSettings() {
  const s = useMeridian();
  const [title, setTitle] = useState("");
  const add = () => {
    if (!title.trim()) return;
    s.patch({ dailyTasks: [...s.dailyTasks, { id: `t${Date.now().toString(36)}`, title: title.trim() }] });
    setTitle("");
  };
  const week = Object.entries(s.doneByDate).sort().slice(-7).reverse();
  return (
    <Section title="Daily tasks">
      <Field label="Study day starts" type="time" value={s.windowStart} onChange={(e) => s.patch({ windowStart: e.target.value })} />
      <Field label="Study day ends" type="time" value={s.windowEnd} onChange={(e) => s.patch({ windowEnd: e.target.value })} />
      {s.windowEnd <= s.windowStart ? <p role="status">The end time must be later than the start time.</p> : null}
      {s.dailyTasks.map((t) => (
        <div key={t.id} className="flex items-center justify-between gap-3">
          <span>{t.title}</span>
          <Button onClick={() => s.patch({ dailyTasks: s.dailyTasks.filter((x) => x.id !== t.id) })}>Remove</Button>
        </div>
      ))}
      <Field label="New task" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Button onClick={add}>Add task</Button>
      {week.map(([date, ids]) => (
        <p key={date}>{date}: {ids.length} completed</p>
      ))}
    </Section>
  );
}
