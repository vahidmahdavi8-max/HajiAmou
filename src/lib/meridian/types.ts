/** Shared types for Meridian. Storage is local; nothing here implies an account. */

export type ExamId =
  | "usmle-step1"
  | "usmle-step2"
  | "usmle-step3"
  | "plab"
  | "neet-pg"
  | "mrcp"
  | "other";

export type Phase = "build" | "consolidate" | "simulation" | "final";

export type Category =
  | "tactical"
  | "evidence"
  | "perspective"
  | "why"
  | "recovery"
  | "humor";

export type ScheduleMode = "random" | "fixed";

/** Tuple rows in the catalog: id, phases ("*" or "build,final"), tone 0–100, short flag, text, optional exams. */
export type RawRow = [string, string, number, 0 | 1, string, string?];
