import assert from "node:assert/strict";
import test from "node:test";
import { paceFor, type DailyTask } from "./pace.ts";

const tasks: DailyTask[] = [
  { id: "a", title: "Task A" },
  { id: "b", title: "Task B" },
  { id: "c", title: "Task C" },
  { id: "d", title: "Task D" },
];
const at = (hours: number, minutes = 0) => new Date(2026, 11, 16, hours, minutes);

test("daily task expectations follow the configured 06:00–20:00 study window", () => {
  assert.equal(paceFor(tasks, [], at(6), "06:00", "20:00").expected, 0);
  assert.equal(paceFor(tasks, [], at(9, 30), "06:00", "20:00").expected, 1);
  assert.equal(paceFor(tasks, ["a"], at(13), "06:00", "20:00").expected, 2);
  assert.equal(paceFor(tasks, ["a", "b", "c"], at(17, 30), "06:00", "20:00").expected, 3);
  assert.equal(paceFor(tasks, [], at(20), "06:00", "20:00").expected, 4);
});

test("one daily task has a meaningful halfway milestone", () => {
  const one = [tasks[0]!];
  assert.equal(paceFor(one, [], at(12, 59), "06:00", "20:00").expected, 0);
  assert.equal(paceFor(one, [], at(13), "06:00", "20:00").expected, 1);
});

test("progress is not expected before the study window and is complete after it", () => {
  assert.equal(paceFor(tasks, [], at(5, 59), "06:00", "20:00").expected, 0);
  assert.equal(paceFor(tasks, [], at(21), "06:00", "20:00").expected, 4);
});

test("invalid or reversed study windows pause expectations safely", () => {
  const reversed = paceFor(tasks, [], at(12), "20:00", "06:00");
  assert.equal(reversed.windowValid, false);
  assert.equal(reversed.expected, 0);
  assert.equal(reversed.pace, "ontrack");
  assert.equal(paceFor(tasks, [], at(12), "not-a-time", "20:00").windowValid, false);
});

test("completed tasks are counted only once and all-done status is preserved", () => {
  const result = paceFor(tasks, ["a", "a", "b", "c", "d", "unknown"], at(8), "06:00", "20:00");
  assert.equal(result.done, 4);
  assert.equal(result.pace, "done");
});
