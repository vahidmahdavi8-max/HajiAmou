export interface DailyTask { id: string; title: string }
export type Pace = "far" | "behind" | "ontrack" | "done";

function minutes(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, mins] = value.split(":").map(Number);
  return hours * 60 + mins;
}

/**
 * Estimate how many checklist items should be complete by this point in the
 * user's study window. Rounded milestones avoid a one-item checklist staying
 * "on pace" until the very last minute of the day.
 */
export function paceFor(tasks: DailyTask[], doneIds: string[], at: Date, start: string, end: string) {
  const total = tasks.length;
  const done = tasks.filter((task) => doneIds.includes(task.id)).length;
  const startMinute = minutes(start);
  const endMinute = minutes(end);
  const windowValid = startMinute !== null && endMinute !== null && endMinute > startMinute;
  const elapsed = windowValid
    ? Math.min(1, Math.max(0, (at.getHours() * 60 + at.getMinutes() - startMinute) / (endMinute - startMinute)))
    : 0;
  const expected = total === 0 || elapsed === 0 ? 0 : Math.round(total * elapsed);
  const gap = expected - done;
  const pace: Pace = total > 0 && done === total ? "done" : gap <= 0 ? "ontrack" : gap / total >= 0.4 ? "far" : "behind";
  return { total, done, expected, pace, windowValid };
}
