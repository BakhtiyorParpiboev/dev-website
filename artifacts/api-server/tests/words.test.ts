import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeWordInput, WORD_NAME_MAX, WORD_DESCRIPTION_MAX } from "../src/lib/words.ts";

test("trims both fields and collapses inner whitespace in the name", () => {
  const result = normalizeWordInput({ name: "  Event   loop \n", description: "\n Runs callbacks.  " });
  assert.deepEqual(result, { ok: true, value: { name: "Event loop", description: "Runs callbacks.", nameKey: "event loop" } });
});

test("builds the same key regardless of capitalization", () => {
  const a = normalizeWordInput({ name: "Idempotency", description: "x" });
  const b = normalizeWordInput({ name: "  IDEMPOTENCY ", description: "y" });
  assert.ok(a.ok && b.ok);
  assert.equal(a.value.nameKey, b.value.nameKey);
  assert.equal(b.value.name, "IDEMPOTENCY");
});

test("rejects empty or whitespace-only fields", () => {
  for (const input of [{ name: "", description: "x" }, { name: "   ", description: "x" }, { name: "API", description: "" }, { name: "API", description: " \n\t " }]) {
    assert.equal(normalizeWordInput(input).ok, false);
  }
});

test("rejects non-string fields", () => {
  assert.equal(normalizeWordInput({ name: 42, description: "x" }).ok, false);
  assert.equal(normalizeWordInput({ name: "API", description: undefined }).ok, false);
});

test("rejects text PostgreSQL cannot store as entered", () => {
  assert.equal(normalizeWordInput({ name: "API\0", description: "text" }).ok, false);
  assert.equal(normalizeWordInput({ name: "API", description: "\uD800" }).ok, false);
  assert.equal(normalizeWordInput({ name: "API 🎈", description: "text" }).ok, true);
});

test("enforces the length limits after trimming", () => {
  assert.equal(normalizeWordInput({ name: "a".repeat(WORD_NAME_MAX), description: "x" }).ok, true);
  assert.equal(normalizeWordInput({ name: `  ${"a".repeat(WORD_NAME_MAX)}  `, description: "x" }).ok, true);
  assert.equal(normalizeWordInput({ name: "a".repeat(WORD_NAME_MAX + 1), description: "x" }).ok, false);
  assert.equal(normalizeWordInput({ name: "API", description: "d".repeat(WORD_DESCRIPTION_MAX) }).ok, true);
  assert.equal(normalizeWordInput({ name: "API", description: "d".repeat(WORD_DESCRIPTION_MAX + 1) }).ok, false);
});
