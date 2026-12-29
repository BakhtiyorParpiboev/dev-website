import { test } from "node:test";
import assert from "node:assert/strict";
import { createBubbles, expandedRadius, MIN_SPEED, staticLayout, step, syncBubbles, type BubbleState } from "./bubble-physics.ts";

const bounds = { width: 900, height: 560 };
const names = ["API", "Idempotency", "Event loop", "Race condition", "Cache", "Dependency injection", "CI/CD", "Load balancer", "Mutex", "Garbage collection"];
const words = names.map((name, i) => ({ id: i + 1, name }));
const DT = 1 / 60;

function run(state: BubbleState, steps: number, start = 0) {
  for (let i = 0; i < steps; i++) step(state, DT, start + i * DT);
  return state;
}

function inside(state: BubbleState) {
  return state.bubbles.every((b) => b.x - b.r >= -0.001 && b.x + b.r <= state.bounds.width + 0.001
    && b.y - b.r >= -0.001 && b.y + b.r <= state.bounds.height + 0.001);
}

test("bubbles stay inside the game area and never stop moving", () => {
  const state = createBubbles(words, bounds, 7);
  for (let i = 0; i < 10_000; i++) {
    step(state, DT, i * DT, { x: 450, y: 280, active: i % 900 < 300 });
    if (i % 250 === 0) {
      assert.ok(inside(state), `inside at step ${i}`);
      for (const b of state.bubbles) assert.ok(Math.hypot(b.vx, b.vy) >= MIN_SPEED - 1e-6, `speed at step ${i}`);
    }
  }
  assert.ok(inside(state));
});

test("each bubble keeps wandering to new places", () => {
  const state = createBubbles(words, bounds, 3);
  const start = state.bubbles.map((b) => ({ x: b.x, y: b.y }));
  run(state, 600);
  state.bubbles.forEach((b, i) => assert.ok(Math.hypot(b.x - start[i].x, b.y - start[i].y) > 20, `bubble ${b.id} moved`));
});

test("the same seed gives the same paths", () => {
  const a = run(createBubbles(words, bounds, 42), 500);
  const b = run(createBubbles(words, bounds, 42), 500);
  assert.deepEqual(a.bubbles.map((x) => [x.x, x.y]), b.bubbles.map((x) => [x.x, x.y]));
  const c = run(createBubbles(words, bounds, 43), 500);
  assert.notDeepEqual(a.bubbles.map((x) => [x.x, x.y]), c.bubbles.map((x) => [x.x, x.y]));
});

test("overlapping bubbles separate", () => {
  const state = createBubbles(words.slice(0, 2), bounds, 1);
  const [a, b] = state.bubbles;
  a.x = 400; a.y = 280; b.x = 405; b.y = 282;
  run(state, 120);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1);
});

test("a pinned bubble does not move", () => {
  const state = createBubbles(words, bounds, 5);
  const pinned = state.bubbles[0];
  pinned.x = 450; pinned.y = 280; pinned.pinned = true;
  run(state, 900);
  assert.equal(pinned.x, 450);
  assert.equal(pinned.y, 280);
});

test("an expanded bubble moves to the centre, grows and pushes neighbours away", () => {
  const state = createBubbles(words, bounds, 9);
  const big = state.bubbles[1];
  big.expanded = true;
  run(state, 240);
  assert.ok(Math.abs(big.x - 450) < 1 && Math.abs(big.y - 280) < 1);
  assert.ok(Math.abs(big.r - expandedRadius(bounds)) < 1);
  for (const other of state.bubbles) {
    if (other === big) continue;
    const gap = Math.hypot(other.x - big.x, other.y - big.y) - big.r - other.r;
    // A bubble may be squeezed between a wall and the opened bubble; it is drawn underneath.
    const atWall = Math.min(other.x - other.r, bounds.width - other.x - other.r, other.y - other.r, bounds.height - other.y - other.r) < 6;
    assert.ok(gap >= -2 || atWall, `bubble ${other.id} cleared (gap ${gap.toFixed(1)})`);
  }
});

test("syncing keeps existing bubbles in place and adds or removes the rest", () => {
  const state = createBubbles(words.slice(0, 3), bounds, 2);
  const kept = { x: state.bubbles[1].x, y: state.bubbles[1].y };
  syncBubbles(state, [words[1], words[2], words[5]]);
  assert.deepEqual(state.bubbles.map((b) => b.id), [2, 3, 6]);
  assert.deepEqual({ x: state.bubbles[0].x, y: state.bubbles[0].y }, kept);
});

test("the still layout fits every bubble without overlap", () => {
  for (const count of [1, 4, 10, 40, 120]) {
    const many = Array.from({ length: count }, (_, i) => ({ id: i + 1, name: names[i % names.length] }));
    for (const area of [bounds, { width: 340, height: 420 }]) {
      const state = staticLayout(createBubbles(many, area, 1));
      assert.ok(inside(state), `${count} inside ${area.width}`);
      const list = state.bubbles;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        assert.ok(Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y) >= list[i].r + list[j].r - 0.001, `${count}: ${i}/${j}`);
      }
    }
  }
});
