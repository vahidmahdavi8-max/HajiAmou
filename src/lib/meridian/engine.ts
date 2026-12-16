/**
 * Phase, tone, and the 14-day rotation.
 * Tone 0 is calm and measured. Tone 100 is blunt and short.
 * No-nonsense keeps only the short imperative lines, and the slider still applies.
 */

import { localDate } from "./dates";
import type { LibMessage } from "./library";
import { LIBRARY } from "./library";
import type { Category, ExamId, Phase } from "./types";

export interface WhyItem {
  id: string;
  text: string;
}

export interface CustomLine {
  id: string;
  text: string;
  category: Exclude<Category, "why">;
  phases: Phase[];
  tone: number;
  short: boolean;
}

export interface Picked {
  messageId: string;
  text: string;
  category: Category;
}

export interface FollowUp {
  text: string;
}

export const PHASE_META: Record<Phase, { label: string; note: string }> = {
  build: {
    label: "Build",
    note: "Learn the map. Volume first, then precision.",
  },
  consolidate: {
    label: "Consolidate",
    note: "Close the gaps you can already name.",
  },
  simulation: {
    label: "Test simulation",
    note: "Timed blocks. Review the misses. Build stamina.",
  },
  final: {
    label: "Final stretch",
    note: "Protect sleep. Light review. No new systems.",
  },
};

export const CATEGORY_LABEL: Record<Category, string> = {
  tactical: "Tactical",
  evidence: "Study method",
  perspective: "Perspective",
  why: "Your reason",
  recovery: "Recovery",
  humor: "Dry humor",
};

export const EXAM_OPTIONS: { id: ExamId; label: string }[] = [
  { id: "usmle-step2", label: "USMLE Step 2 CK" },
  { id: "usmle-step1", label: "USMLE Step 1" },
  { id: "usmle-step3", label: "USMLE Step 3" },
  { id: "plab", label: "PLAB" },
  { id: "neet-pg", label: "NEET-PG" },
  { id: "mrcp", label: "MRCP" },
  { id: "other", label: "Other" },
];

const WEIGHTS: Record<Phase, Record<Category, number>> = {
  build: { tactical: 34, evidence: 24, perspective: 14, why: 8, recovery: 14, humor: 6 },
  consolidate: { tactical: 30, evidence: 20, perspective: 16, why: 10, recovery: 16, humor: 8 },
  simulation: { tactical: 34, evidence: 12, perspective: 14, why: 10, recovery: 22, humor: 8 },
  final: { tactical: 14, evidence: 6, perspective: 22, why: 14, recovery: 36, humor: 8 },
};

const TWO_WEEKS = 14 * 86400000;

export function examLabel(exam: ExamId, custom: string): string {
  if (exam === "other") return custom.trim() || "Your exam";
  return EXAM_OPTIONS.find((item) => item.id === exam)?.label ?? "Your exam";
}

export function phaseFor(days: number): Phase {
  if (days <= 7) return "final";
  if (days <= 30) return "simulation";
  if (days <= 90) return "consolidate";
  return "build";
}

/** Exam-week mode borrows the final-stretch mix, even if you turn it on early. */
export function effectivePhase(days: number, examWeek: boolean): Phase {
  if (examWeek) return "final";
  return phaseFor(days);
}

export function fillText(
  text: string,
  ctx: { specialty: string; exam: string; days: number },
): string {
  const specialty = ctx.specialty.trim() || "the work you are training for";
  return text
    .replaceAll("{specialty}", specialty)
    .replaceAll("{exam}", ctx.exam)
    .replaceAll("{days}", String(Math.max(0, ctx.days)));
}

export interface PickInput {
  exam: ExamId;
  phase: Phase;
  tone: number;
  noNonsense: boolean;
  categories: Record<Category, boolean>;
  history: { id: string; at: string }[];
  whys: WhyItem[];
  custom: CustomLine[];
  hiddenIds: string[];
  lastCategory: Category | null;
  specialty: string;
  examName: string;
  daysLeft: number;
  now?: number;
  salt?: string;
  pace?: "far" | "behind" | "ontrack" | "done";
  checkIns?: { at: string; response: "done" | "later" | "struggling" }[];
}

export type Momentum = "struggling" | "steady" | "neutral";

/** Last 7 days of check-ins. Fewer than 3 is too little to judge. */
export function momentumFor(checkIns: PickInput["checkIns"], now: number): Momentum {
  const week = (checkIns ?? []).filter((c) => {
    const age = now - Date.parse(c.at);
    return age >= 0 && age < 7 * 86400000;
  });
  if (week.length < 3) return "neutral";
  const done = week.filter((c) => c.response === "done").length / week.length;
  return done < 0.4 ? "struggling" : done >= 0.7 ? "steady" : "neutral";
}

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function asLib(line: CustomLine): LibMessage {
  return {
    id: line.id,
    text: line.text,
    category: line.category,
    phases: line.phases,
    tone: line.tone,
    short: line.short,
  };
}

function whyAsLib(item: WhyItem): LibMessage {
  const text = item.text.trim();
  return {
    id: item.id,
    text,
    category: "perspective",
    phases: [],
    tone: 30,
    short: text.length <= 72,
  };
}

function recentIds(input: PickInput, now: number): Set<string> {
  const recent = new Set<string>();
  for (const entry of input.history) {
    const at = Date.parse(entry.at);
    if (Number.isFinite(at) && now - at < TWO_WEEKS) recent.add(entry.id);
  }
  return recent;
}

function eligible(input: PickInput, recent: Set<string> | null): Array<LibMessage & { why?: boolean }> {
  const pool: Array<LibMessage & { why?: boolean }> = [
    ...LIBRARY,
    ...input.custom.map(asLib),
  ];
  if (input.categories.why) {
    for (const item of input.whys) {
      if (item.text.trim()) pool.push({ ...whyAsLib(item), why: true });
    }
  }
  return pool.filter((message) => {
    if (input.hiddenIds.includes(message.id)) return false;
    const category: Category = message.why ? "why" : message.category;
    if (!input.categories[category]) return false;
    if (message.phases.length > 0 && !message.phases.includes(input.phase)) return false;
    if (message.exams && !message.exams.includes(input.exam)) return false;
    if (input.noNonsense && !message.short) return false;
    if (recent?.has(message.id)) return false;
    return true;
  });
}

function scored(messages: Array<LibMessage & { why?: boolean }>, input: PickInput) {
  return messages.map((message) => {
    const category: Category = message.why ? "why" : message.category;
    const toneFit = 1 - Math.abs(message.tone - input.tone) / 100;
    let score = WEIGHTS[input.phase][category] * (0.4 + toneFit);
    if (input.tone >= 70 && message.short) score *= 1.25;
    if (input.tone <= 30 && message.short) score *= 0.85;
    if (input.lastCategory && category === input.lastCategory) score *= 0.45;
    const mood = momentumFor(input.checkIns, input.now ?? Date.now());
    if (mood === "struggling" && category === "recovery") score *= 1.8;
    if (mood === "steady" && category === "tactical") score *= 1.2;
    if (input.pace === "far" && category === "recovery") score *= 2;
    if (input.pace === "behind" && category === "tactical") score *= 1.8;
    if (input.pace === "done" && category === "perspective") score *= 2;
    return { message, category, score };
  });
}

export function pickMessage(input: PickInput): Picked | null {
  const now = input.now ?? Date.now();
  let pool = eligible(input, recentIds(input, now));
  if (pool.length === 0) pool = eligible(input, null);
  if (pool.length === 0) return null;

  const ranked = scored(pool, input).sort((a, b) => b.score - a.score);
  const topScore = ranked[0]?.score ?? 0;
  const band = ranked.filter((item) => item.score >= topScore * 0.82);
  const seed = hashString(
    `${localDate(new Date(now))}:${input.salt ?? ""}:${input.tone}:${input.phase}:${input.history.length}:${band.length}`,
  );
  const chosen = band[seed % band.length] ?? ranked[0];
  if (!chosen) return null;
  return {
    messageId: chosen.message.id,
    category: chosen.category,
    text: fillText(chosen.message.text, {
      specialty: input.specialty,
      exam: input.examName,
      days: input.daysLeft,
    }),
  };
}

export function sampleLine(input: PickInput): string {
  return pickMessage(input)?.text ?? "Turn a category back on to hear a line.";
}

export function strugglingPlan(input: { tone: number; noNonsense: boolean }): FollowUp {
  if (input.noNonsense || input.tone >= 70) {
    return { text: "Make it smaller. Ten questions, or stop for the night." };
  }
  return {
    text: "Make it smaller. Ten questions on one topic, a single 25-minute block, or stop for the night. Pick one.",
  };
}
