import { test } from "node:test";
import assert from "node:assert/strict";
import { getLevel, LEVELS } from "./levels.ts";

test("starts at Hello, World with no words", () => {
  const info = getLevel(0);
  assert.equal(info.level, 1);
  assert.equal(info.title, "Hello, World");
  assert.equal(info.next?.title, "Junior Debugger");
  assert.equal(info.progress, 0);
});

test("stays on a level until the next threshold", () => {
  const two = getLevel(2);
  assert.equal(two.level, 1);
  assert.ok(Math.abs(two.progress - 2 / 3) < 1e-9);
  const three = getLevel(3);
  assert.equal(three.level, 2);
  assert.equal(three.title, "Junior Debugger");
  assert.equal(three.progress, 0);
});

test("reaches the top level at 150 and stays there", () => {
  const below = getLevel(149);
  assert.equal(below.title, "Principal Architect");
  assert.ok(below.progress > 0.97 && below.progress < 1);
  for (const count of [150, 1000]) {
    const top = getLevel(count);
    assert.equal(top.level, LEVELS.length);
    assert.equal(top.title, "10x Legend");
    assert.equal(top.next, null);
    assert.equal(top.progress, 1);
  }
});

test("treats invalid counts as zero", () => {
  assert.equal(getLevel(-5).level, 1);
  assert.equal(getLevel(Number.NaN).level, 1);
});

test("every threshold maps to its own level", () => {
  LEVELS.forEach((level, i) => assert.equal(getLevel(level.min).level, i + 1));
});
