/**
 * Daily nudge times.
 * Random mode divides the window into equal bands and picks one stable minute
 * in each band, so times do not jump every time the app renders.
 * Fixed mode uses the times you set, if they fall inside the window.
 * Exam-week mode ends the window at 21:00 when that is still after the start.
 */

import { fromMinutes, localDate, parseLocal, toMinutes } from "./dates";
import type { ScheduleMode } from "./types";

export interface Slot {
  id: string;
  at: Date;
}

export function effectiveEnd(start: string, end: string, examWeek: boolean): string {
  if (examWeek && end > "21:00" && start < "21:00") return "21:00";
  return end;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function daySlots(args: {
  date: Date;
  perDay: number;
  start: string;
  end: string;
  mode: ScheduleMode;
  fixedTimes: string[];
  salt: string;
  examWeek: boolean;
}): Slot[] {
  const end = effectiveEnd(args.start, args.end, args.examWeek);
  const startMin = toMinutes(args.start);
  const endMin = toMinutes(end);
  if (!(endMin > startMin)) return [];

  const dateKey = localDate(args.date);
  const n = Math.min(10, Math.max(1, Math.round(args.perDay)));
  const make = (mins: number): Slot => {
    const hhmm = fromMinutes(mins);
    return {
      id: `${dateKey}T${hhmm}`,
      at: new Date(parseLocal(dateKey).getTime() + mins * 60000),
    };
  };

  if (args.mode === "fixed") {
    const unique: number[] = [];
    for (const t of args.fixedTimes) {
      const m = toMinutes(t);
      if (m < startMin || m >= endMin) continue;
      if (unique[unique.length - 1] !== m) unique.push(m);
    }
    unique.sort((a, b) => a - b);
    const deduped: number[] = [];
    for (const m of unique) {
      if (deduped[deduped.length - 1] !== m) deduped.push(m);
    }
    return deduped.slice(0, n).map(make);
  }

  const rand = mulberry32(hashString(`${dateKey}:${args.salt}`));
  const span = endMin - startMin;
  const out: Slot[] = [];
  for (let i = 0; i < n; i++) {
    const segStart = startMin + Math.floor((span * i) / n);
    const segEnd = startMin + Math.floor((span * (i + 1)) / n);
    const width = Math.max(1, segEnd - segStart);
    const pick = segStart + Math.floor(rand() * width);
    out.push(make(Math.min(pick, endMin - 1)));
  }
  return out;
}

/** Evenly spaced HH:mm strings inside a window, for the fixed-time editor. */
export function spreadTimes(start: string, end: string, count: number): string[] {
  const a = toMinutes(start);
  const b = toMinutes(end);
  const n = Math.min(10, Math.max(1, count));
  if (!(b > a)) return [];
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const mins = a + Math.round(((i + 0.5) * (b - a)) / n);
    out.push(fromMinutes(mins));
  }
  return out;
}
