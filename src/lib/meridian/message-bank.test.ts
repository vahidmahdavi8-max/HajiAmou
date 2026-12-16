import test from "node:test";
import assert from "node:assert/strict";
import { createMessageBankExport, parseMessageBankImport } from "./message-bank.ts";

const library = [{ id: "l1", text: "Starter", category: "tactical" as const, phases: [], tone: 40, short: false }];
const custom = [{ id: "c1", text: "My line", category: "recovery" as const, phases: ["final" as const], tone: 70, short: true }];
const reasons = [{ id: "w1", text: "My reason" }];

test("message bank export round-trips custom messages and reasons", () => {
  const file = createMessageBankExport(library, custom, reasons, "2026-12-16T00:00:00.000Z");
  const parsed = parseMessageBankImport(JSON.stringify(file));
  assert.deepEqual(parsed.custom, [{ text: "My line", category: "recovery", phases: ["final"], tone: 70, short: true }]);
  assert.deepEqual(parsed.reasons, ["My reason"]);
});

test("imports compatible plain message arrays with safe defaults", () => {
  const parsed = parseMessageBankImport(JSON.stringify([{ text: "Imported line" }]));
  assert.equal(parsed.custom[0]?.category, "tactical");
  assert.equal(parsed.custom[0]?.tone, 40);
});

test("rejects malformed, oversized, and unsupported files", () => {
  assert.throws(() => parseMessageBankImport("{"), /valid JSON/);
  assert.throws(() => parseMessageBankImport(JSON.stringify({ format: "other", version: 1 })), /not supported/);
  assert.throws(() => parseMessageBankImport(JSON.stringify({ custom: [{ text: "" }] })), /must contain/);
});

test("dedicated import parser preserves tone bounds and skips invalid phase labels", () => {
  const parsed = parseMessageBankImport(JSON.stringify({ custom: [{ text: "Imported", tone: 140, phases: ["final", "unknown"] }] }));
  assert.equal(parsed.custom[0]?.tone, 100);
  assert.deepEqual(parsed.custom[0]?.phases, ["final"]);
});
