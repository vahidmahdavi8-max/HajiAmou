import { paceFor } from "./pace";
/**
 * Local-only state. The backup file is the optional copy; nothing is uploaded.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { addDays, daysUntil, localDate, parseLocal } from "./dates";
import {
  effectivePhase,
  examLabel,
  pickMessage,
  strugglingPlan,
  type CustomLine,
  type FollowUp,
  type WhyItem,
} from "./engine";
import { findPlanned, migratePersisted } from "./notification-plan";
import { daySlots } from "./schedule";
import type { Category, ExamId, ScheduleMode } from "./types";

export type { CustomLine, FollowUp, WhyItem };

export interface LogEntry {
  date: string;
  hours: number;
  questions: number;
  correct: number;
  topics: string[];
}

export interface CheckIn {
  id: string;
  at: string;
  response: "done" | "later" | "struggling";
  messageId: string;
}

export interface ActiveNudge {
  key: string;
  messageId: string;
  text: string;
  category: Category;
  at: string;
  slotId: string | null;
  manual: boolean;
}

export interface Data {
  exam: ExamId;
  examCustom: string;
  specialty: string;
  examDate: string;
  setupDismissed: boolean;
  theme: "dark" | "light";
  tone: number;
  noNonsense: boolean;
  streakEnabled: boolean;
  perDay: number;
  windowStart: string;
  windowEnd: string;
  scheduleMode: ScheduleMode;
  fixedTimes: string[];
  pausedUntil: string | null;
  snoozeUntil: string | null;
  examWeek: boolean;
  categories: Record<Category, boolean>;
  whys: WhyItem[];
  custom: CustomLine[];
  favorites: string[];
  hiddenIds: string[];
  history: { id: string; at: string }[];
  focus: Record<string, [string, string, string]>;
  logs: LogEntry[];
  checkIns: CheckIn[];
  dailyTasks: { id: string; title: string }[];
  doneByDate: Record<string, string[]>;
  streak: number;
  streakLast: string | null;
  aiEnabled: boolean;
  delivered: string[];
  active: ActiveNudge | null;
  followUp: FollowUp | null;
  salt: string;
  lastCategory: Category | null;
}

const initial: Data = {
  exam: "usmle-step2",
  examCustom: "",
  specialty: "",
  examDate: "2027-04-22",
  setupDismissed: false,
  theme: "dark",
  tone: 40,
  noNonsense: false,
  streakEnabled: false,
  perDay: 4,
  windowStart: "06:00",
  windowEnd: "20:00",
  scheduleMode: "random",
  fixedTimes: ["08:30", "12:00", "16:00", "20:00"],
  pausedUntil: null,
  snoozeUntil: null,
  examWeek: false,
  categories: {
    tactical: true,
    evidence: true,
    perspective: true,
    why: true,
    recovery: true,
    humor: true,
  },
  whys: [],
  custom: [],
  favorites: [],
  hiddenIds: [],
  history: [],
  focus: {},
  logs: [],
  checkIns: [],
  dailyTasks: [],
  doneByDate: {},
  streak: 0,
  streakLast: null,
  aiEnabled: false,
  delivered: [],
  active: null,
  followUp: null,
  salt: "meridian",
  lastCategory: null,
};

const DATA_KEYS = Object.keys(initial) as (keyof Data)[];
const EXAMS = new Set<ExamId>([
  "usmle-step1",
  "usmle-step2",
  "usmle-step3",
  "plab",
  "neet-pg",
  "mrcp",
  "other",
]);

function snapshotData(state: Data): Data {
  const snapshot = { ...initial, categories: { ...initial.categories } };
  for (const key of DATA_KEYS) {
    (snapshot as Record<keyof Data, Data[keyof Data]>)[key] = state[key];
  }
  snapshot.categories = { ...initial.categories, ...state.categories };
  return snapshot;
}

function touchStreak(data: Data, today: string): Pick<Data, "streak" | "streakLast"> {
  if (!data.streakEnabled) return { streak: data.streak, streakLast: data.streakLast };
  if (data.streakLast === today) return { streak: data.streak, streakLast: data.streakLast };
  const next = data.streakLast === addDays(today, -1) ? data.streak + 1 : 1;
  return { streak: next, streakLast: today };
}

export function pickContext(data: Data, now: Date) {
  const days = daysUntil(data.examDate, now);
  return {
    exam: data.exam,
    phase: effectivePhase(days, data.examWeek),
    tone: data.tone,
    noNonsense: data.noNonsense,
    categories: data.categories,
    history: data.history,
    whys: data.whys,
    custom: data.custom,
    hiddenIds: data.hiddenIds,
    lastCategory: data.lastCategory,
    checkIns: data.checkIns,
    specialty: data.specialty,
    examName: examLabel(data.exam, data.examCustom),
    daysLeft: days,
    now: now.getTime(),
    salt: data.salt,
    pace: data.dailyTasks.length
      ? paceFor(data.dailyTasks, data.doneByDate[localDate(now)] ?? [], now, data.windowStart, data.windowEnd).pace
      : undefined,
  };
}

function prune(data: Data, now: Date): Pick<Data, "history" | "delivered" | "checkIns"> {
  const cutoff = now.getTime() - 16 * 86400000;
  return {
    history: data.history.filter((entry) => Date.parse(entry.at) >= cutoff).slice(-400),
    delivered: data.delivered.slice(-48),
    checkIns: data.checkIns.slice(-200),
  };
}

function id(): string {
  return crypto.randomUUID();
}

function morningAfter(data: Data, now: Date): string {
  const day = parseLocal(addDays(localDate(now), 1));
  const [h, m] = data.windowStart.split(":").map(Number);
  day.setHours(h || 7, m || 0, 0, 0);
  return day.toISOString();
}

interface Actions {
  patch: (partial: Partial<Data>) => void;
  dismissSetup: () => void;
  setFocus: (date: string, items: [string, string, string]) => void;
  saveLog: (entry: LogEntry) => void;
  addWhy: (text: string) => void;
  removeWhy: (id: string) => void;
  addCustom: (line: Omit<CustomLine, "id">) => void;
  updateCustom: (id: string, line: Omit<CustomLine, "id">) => void;
  removeCustom: (id: string) => void;
  toggleFavorite: (id: string) => void;
  hideLine: (id: string) => void;
  unhide: (id: string) => void;
  showOne: () => void;
  presentLine: (line: { messageId: string; text: string; category: Category; slotId: string; at: string }) => void;
  respond: (response: CheckIn["response"]) => void;
  dismissFollowUp: () => void;
  shrinkTask: () => void;
  block25: () => void;
  pauseToday: () => void;
  resume: () => void;
  reshuffle: () => void;
  exportJson: () => string;
  importJson: (text: string) => string | null;
  resetAll: () => void;
  sync: (now: Date) => void;
}

export const useMeridian = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...initial,
      patch: (partial) => set(partial),
      dismissSetup: () => set({ setupDismissed: true }),
      setFocus: (date, items) =>
        set((state) => ({ focus: { ...state.focus, [date]: items } })),
      saveLog: (entry) =>
        set((state) => ({
          logs: [...state.logs.filter((item) => item.date !== entry.date), entry].sort((a, b) =>
            a.date < b.date ? -1 : 1,
          ),
        })),
      addWhy: (text) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        set((state) => ({ whys: [...state.whys, { id: id(), text: trimmed.slice(0, 280) }] }));
      },
      removeWhy: (whyId) =>
        set((state) => ({ whys: state.whys.filter((item) => item.id !== whyId) })),
      addCustom: (line) =>
        set((state) => ({
          custom: [...state.custom, { ...line, id: id(), text: line.text.trim().slice(0, 400) }],
        })),
      updateCustom: (lineId, line) =>
        set((state) => ({
          custom: state.custom.map((item) =>
            item.id === lineId ? { ...item, ...line, text: line.text.trim().slice(0, 400) } : item,
          ),
        })),
      removeCustom: (lineId) =>
        set((state) => ({
          custom: state.custom.filter((item) => item.id !== lineId),
          favorites: state.favorites.filter((item) => item !== lineId),
        })),
      toggleFavorite: (lineId) =>
        set((state) => ({
          favorites: state.favorites.includes(lineId)
            ? state.favorites.filter((item) => item !== lineId)
            : [...state.favorites, lineId],
        })),
      hideLine: (lineId) =>
        set((state) => ({
          hiddenIds: state.hiddenIds.includes(lineId) ? state.hiddenIds : [...state.hiddenIds, lineId],
        })),
      unhide: (lineId) =>
        set((state) => ({ hiddenIds: state.hiddenIds.filter((item) => item !== lineId) })),
      showOne: () => {
        const now = new Date();
        const state = get();
        const picked = pickMessage(pickContext(state, now));
        if (!picked) return;
        set({
          active: {
            key: `manual-${now.getTime()}`,
            messageId: picked.messageId,
            text: picked.text,
            category: picked.category,
            at: now.toISOString(),
            slotId: null,
            manual: true,
          },
          lastCategory: picked.category,
          history: [...state.history, { id: picked.messageId, at: now.toISOString() }].slice(-400),
          followUp: null,
        });
      },
      presentLine: (line) => {
        set((state) => {
          const delivered = state.delivered.includes(line.slotId)
            ? state.delivered
            : [...state.delivered, line.slotId].slice(-48);
          const seen = state.history.some((entry) => entry.id === line.messageId && entry.at === line.at);
          return {
            active: {
              key: line.slotId,
              messageId: line.messageId,
              text: line.text,
              category: line.category,
              at: line.at,
              slotId: line.slotId,
              manual: false,
            },
            delivered,
            history: seen ? state.history : [...state.history, { id: line.messageId, at: line.at }].slice(-400),
            lastCategory: line.category,
            followUp: null,
          };
        });
      },
      respond: (response) => {
        const state = get();
        if (!state.active) return;
        const now = new Date();
        const checkIns = [
          ...state.checkIns,
          {
            id: id(),
            at: now.toISOString(),
            response,
            messageId: state.active.messageId,
          },
        ].slice(-200);
        if (response === "done") {
          set({
            ...touchStreak(state, localDate(now)),
            checkIns,
            active: null,
            followUp: null,
          });
          return;
        }
        if (response === "later") {
          set({
            checkIns,
            active: null,
            followUp: null,
            snoozeUntil: new Date(now.getTime() + 90 * 60000).toISOString(),
          });
          return;
        }
        set({
          checkIns,
          active: null,
          followUp: strugglingPlan({ tone: state.tone, noNonsense: state.noNonsense }),
        });
      },
      dismissFollowUp: () => set({ followUp: null }),
      shrinkTask: () => set({ followUp: { text: "Ten questions. One topic. Then stop." } }),
      block25: () =>
        set({
          followUp: {
            text: "Twenty-five minutes. One block. Then stand up and decide whether to continue.",
          },
        }),
      pauseToday: () => {
        const state = get();
        set({
          pausedUntil: morningAfter(state, new Date()),
          snoozeUntil: null,
          active: null,
          followUp: null,
        });
      },
      resume: () => set({ pausedUntil: null, snoozeUntil: null }),
      reshuffle: () => set({ salt: id().slice(0, 8), delivered: [] }),
      exportJson: () => JSON.stringify(snapshotData(get()), null, 2),
      importJson: (text) => {
        let raw: unknown;
        try {
          raw = JSON.parse(text);
        } catch {
          return "That file is not a readable backup.";
        }
        if (!raw || typeof raw !== "object") return "That file is not a Meridian backup.";
        const value = raw as Partial<Data>;
        if (value.exam && !EXAMS.has(value.exam)) return "That backup is from a different version.";
        if (value.examDate && !/^\d{4}-\d{2}-\d{2}$/.test(value.examDate)) {
          return "The exam date in that backup is not usable.";
        }
        const next = snapshotData({ ...initial, ...value, categories: { ...initial.categories, ...value.categories } });
        if (!EXAMS.has(next.exam)) next.exam = initial.exam;
        next.tone = Math.max(0, Math.min(100, Number(next.tone) || 0));
        next.perDay = Math.max(1, Math.min(10, Math.round(Number(next.perDay) || 4)));
        next.whys = Array.isArray(next.whys) ? next.whys.filter((item) => item && item.id && item.text) : [];
        next.custom = Array.isArray(next.custom) ? next.custom.filter((item) => item && item.id && item.text) : [];
        next.logs = Array.isArray(next.logs) ? next.logs : [];
        next.focus = next.focus && typeof next.focus === "object" ? next.focus : {};
        next.favorites = Array.isArray(next.favorites) ? next.favorites : [];
        next.hiddenIds = Array.isArray(next.hiddenIds) ? next.hiddenIds : [];
        next.history = Array.isArray(next.history) ? next.history : [];
        next.checkIns = Array.isArray(next.checkIns) ? next.checkIns : [];
        next.fixedTimes = Array.isArray(next.fixedTimes) ? next.fixedTimes : initial.fixedTimes;
        next.dailyTasks = Array.isArray(next.dailyTasks) ? next.dailyTasks.filter((t) => t && t.id && t.title) : [];
        next.doneByDate = next.doneByDate && typeof next.doneByDate === "object" ? next.doneByDate : {};
        next.delivered = [];
        next.active = null;
        next.followUp = null;
        set(next);
        return null;
      },
      resetAll: () => set({ ...initial, salt: id().slice(0, 8) }),
      sync: (now) => {
        const state = get();
        const pruned = prune(state, now);
        const paused = Boolean(state.pausedUntil && Date.parse(state.pausedUntil) > now.getTime());
        const snoozed = Boolean(state.snoozeUntil && Date.parse(state.snoozeUntil) > now.getTime());
        if (paused || snoozed) {
          if (
            pruned.history.length !== state.history.length ||
            pruned.delivered.length !== state.delivered.length
          ) {
            set(pruned);
          }
          return;
        }
        const slots = daySlots({
          date: now,
          perDay: state.perDay,
          start: state.windowStart,
          end: state.windowEnd,
          mode: state.scheduleMode,
          fixedTimes: state.fixedTimes,
          salt: state.salt,
          examWeek: state.examWeek,
        });
        const due = slots.filter(
          (slot) => slot.at.getTime() <= now.getTime() && !state.delivered.includes(slot.id),
        );
        if (due.length === 0) {
          if (pruned.history.length !== state.history.length) set(pruned);
          return;
        }
        const slot = due[due.length - 1];
        if (!slot) return;
        const planned = findPlanned(slot.id);
        const picked = planned
          ? { messageId: planned.messageId, text: planned.text, category: planned.category }
          : pickMessage(pickContext({ ...state, ...pruned }, now));
        const delivered = [...state.delivered, ...due.map((item) => item.id)].slice(-48);
        if (!picked) {
          set({ ...pruned, delivered });
          return;
        }
        set({
          ...pruned,
          delivered,
          lastCategory: picked.category,
          history: [...pruned.history, { id: picked.messageId, at: now.toISOString() }].slice(-400),
          active: {
            key: slot.id,
            messageId: picked.messageId,
            text: picked.text,
            category: picked.category,
            at: now.toISOString(),
            slotId: slot.id,
            manual: false,
          },
        });
      },
    }),
    {
      name: "meridian",
      version: 3,
      migrate: (persisted, version) => migratePersisted(persisted, version) as unknown as Data,
      partialize: (state) => snapshotData(state),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<Data>;
        return {
          ...current,
          ...stored,
          categories: { ...initial.categories, ...stored.categories },
        };
      },
    },
  ),
);
