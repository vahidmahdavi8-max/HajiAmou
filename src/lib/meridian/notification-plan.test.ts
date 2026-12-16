import assert from "node:assert/strict";
import test from "node:test";
import { buildNotificationPlan, migratePersisted, notificationId, type PlanSource } from "./notification-plan.ts";

function source(partial: Partial<PlanSource> = {}): PlanSource {
  return {
    exam: "usmle-step2",
    examCustom: "",
    specialty: "",
    examDate: "2027-04-22",
    tone: 40,
    noNonsense: false,
    perDay: 4,
    windowStart: "07:00",
    windowEnd: "22:00",
    scheduleMode: "fixed",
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
    hiddenIds: [],
    history: [],
    salt: "meridian",
    lastCategory: null,
    ...partial,
  };
}

const morning = new Date(2026, 11, 16, 6, 0, 0, 0);

test("fixed times inside the window are scheduled across the horizon", () => {
  const notes = buildNotificationPlan(source(), morning, 2);
  const days = new Set(notes.map((note) => note.slotId.slice(0, 10)));
  assert.equal(days.size, 3);
  assert.equal(notes.length, 12);
  assert.ok(notes.every((note) => note.text.length > 0));
  assert.equal(new Set(notes.map((note) => note.id)).size, notes.length);
  assert.deepEqual(
    notes.filter((note) => note.slotId.startsWith("2026-12-16")).map((note) => note.slotId),
    ["2026-12-16T08:30", "2026-12-16T12:00", "2026-12-16T16:00", "2026-12-16T20:00"],
  );
});

test("times outside the window are quiet hours", () => {
  const notes = buildNotificationPlan(
    source({ windowStart: "09:00", windowEnd: "17:00", perDay: 4 }),
    morning,
    0,
  );
  assert.deepEqual(
    notes.map((note) => note.slotId),
    ["2026-12-16T12:00", "2026-12-16T16:00"],
  );
});

test("a closed window schedules nothing", () => {
  const notes = buildNotificationPlan(source({ windowStart: "22:00", windowEnd: "07:00" }), morning, 3);
  assert.equal(notes.length, 0);
});

test("pause holds every slot until it ends", () => {
  const pausedUntil = new Date(2026, 11, 17, 7, 0, 0, 0).toISOString();
  const notes = buildNotificationPlan(source({ pausedUntil }), morning, 1);
  assert.ok(notes.every((note) => note.slotId.startsWith("2026-12-17")));
  assert.equal(notes.length, 4);
});

test("snooze defers lines that would have fired and adds one reminder", () => {
  const snoozeUntil = new Date(2026, 11, 16, 9, 0, 0, 0).toISOString();
  const notes = buildNotificationPlan(source({ snoozeUntil }), morning, 0);
  assert.equal(notes[0]?.kind, "snooze");
  assert.equal(notes.filter((note) => note.kind === "slot").map((note) => note.slotId).join(","), [
    "2026-12-16T12:00",
    "2026-12-16T16:00",
    "2026-12-16T20:00",
  ].join(","));
});

test("notification ids stay stable", () => {
  assert.equal(notificationId("slot:2026-12-16T08:30"), notificationId("slot:2026-12-16T08:30"));
  assert.notEqual(notificationId("slot:2026-12-16T08:30"), notificationId("slot:2026-12-16T12:00"));
});

test("only the old factory exam date moves to 22 April 2027", () => {
  assert.equal(migratePersisted({ examDate: "2027-05-15", tone: 10 }, 1).examDate, "2027-04-22");
  assert.equal(migratePersisted({ examDate: "2027-05-15", tone: 10 }, 1).tone, 10);
  assert.equal(migratePersisted({ examDate: "2027-06-01" }, 1).examDate, "2027-06-01");
  assert.equal(migratePersisted({ examDate: "2027-05-15" }, 2).examDate, "2027-05-15");
});
