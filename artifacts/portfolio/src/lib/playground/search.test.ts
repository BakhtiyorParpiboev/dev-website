import { test } from "node:test";
import assert from "node:assert/strict";
import { matchWords } from "./search.ts";

const words = [
  { id: 1, name: "Cache invalidation" },
  { id: 2, name: "CDN cache" },
  { id: 3, name: "Event loop" },
];

test("matches names ignoring case", () => {
  assert.deepEqual([...matchWords(words, "CACHE")!], [1, 2]);
});

test("ignores extra spaces in the query and the name", () => {
  assert.deepEqual([...matchWords(words, "  event    LOOP ")!], [3]);
  assert.deepEqual([...matchWords([{ id: 9, name: "Event  loop" }], "event loop")!], [9]);
});

test("returns null for an empty query", () => {
  assert.equal(matchWords(words, ""), null);
  assert.equal(matchWords(words, "   "), null);
});

test("returns an empty set when nothing matches", () => {
  assert.equal(matchWords(words, "kubernetes")!.size, 0);
});
