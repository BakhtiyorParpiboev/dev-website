// Word Bubbles motion. Pure functions over plain objects, so the same seed
// always gives the same paths and the module can be tested without a DOM.
// Randomness is drawn only when a bubble is created, never per frame.

export type Bounds = { width: number; height: number };
export type Pointer = { x: number; y: number; active: boolean };

export type Bubble = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Resting radius from the name length and word count. */
  radius: number;
  /** Radius drawn this frame (breathing or expanding). */
  r: number;
  /** Stable per-bubble values in [0, 1). */
  seed: number;
  phase: number;
  /** Cruise speed in px/s. */
  speed: number;
  /** Stays in place (keyboard focus) but keeps its velocity for later. */
  pinned: boolean;
  /** Moves to the centre and grows to show its description. */
  expanded: boolean;
};

export type BubbleState = { bubbles: Bubble[]; bounds: Bounds; seed: number; compact: boolean };

export const MIN_SPEED = 12;
export const MAX_SPEED = 48;
const WALL_PADDING = 4;
const BREATH = 0.035;
const POINTER_RANGE = 110;

// A small deterministic PRNG (mulberry32).
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/** Smooth 1D value noise in [-1, 1], continuous in t. */
export function noise1(t: number) {
  const i = Math.floor(t);
  const f = t - i;
  const s = f * f * (3 - 2 * f);
  return hash(i) + (hash(i + 1) - hash(i)) * s;
}

/** Radius before fitting: longer names get bigger bubbles. */
function baseRadius(name: string, compact: boolean) {
  const length = [...name].length;
  return compact ? 15 + Math.min(length, 18) * 0.9 : 36 + Math.min(length, 24) * 2.1;
}

/** Scales radii so bubbles together cover at most ~38% of the arena. */
export function fitRadii(names: readonly string[], bounds: Bounds, compact = false) {
  const raw = names.map((name) => baseRadius(name, compact));
  const area = Math.max(1, bounds.width * bounds.height);
  const covered = raw.reduce((sum, r) => sum + Math.PI * r * r, 0);
  const scale = covered > 0 ? Math.min(1, Math.sqrt((area * 0.38) / covered)) : 1;
  const limit = Math.max(8, Math.min(bounds.width, bounds.height) / 2 - WALL_PADDING);
  return raw.map((r) => Math.min(limit, Math.max(compact ? 9 : 26, r * scale)));
}

export function expandedRadius(bounds: Bounds) {
  return Math.max(60, Math.min(170, Math.min(bounds.width, bounds.height) / 2 - 10));
}

function seedFor(id: number, seed: number) {
  return (Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(seed + 1, 0x85ebca6b)) >>> 0;
}

function spawn(id: number, radius: number, state: BubbleState, others: readonly Bubble[]): Bubble {
  const rand = random(seedFor(id, state.seed));
  const { width, height } = state.bounds;
  const pad = radius + WALL_PADDING;
  let x = width / 2, y = height / 2;
  // Try a few positions and keep the one farthest from existing bubbles.
  let best = -Infinity;
  for (let attempt = 0; attempt < 24; attempt++) {
    const cx = pad + rand() * Math.max(0, width - pad * 2);
    const cy = pad + rand() * Math.max(0, height - pad * 2);
    let gap = Infinity;
    for (const o of others) gap = Math.min(gap, Math.hypot(o.x - cx, o.y - cy) - o.r - radius);
    if (gap > best) { best = gap; x = cx; y = cy; }
    if (gap > 12) break;
  }
  const angle = rand() * Math.PI * 2;
  const speed = (state.compact ? 10 : 18) + rand() * (state.compact ? 8 : 14);
  return {
    id, x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius, r: radius,
    seed: rand(), phase: rand(), speed,
    pinned: false, expanded: false,
  };
}

export function createBubbles(
  words: readonly { id: number; name: string }[],
  bounds: Bounds,
  seed = 1,
  compact = false,
): BubbleState {
  const state: BubbleState = { bubbles: [], bounds: { ...bounds }, seed, compact };
  return syncBubbles(state, words);
}

/** Adds new words, removes deleted ones and refits radii; existing bubbles keep their place. */
export function syncBubbles(state: BubbleState, words: readonly { id: number; name: string }[]): BubbleState {
  const radii = fitRadii(words.map((w) => w.name), state.bounds, state.compact);
  const existing = new Map(state.bubbles.map((b) => [b.id, b]));
  const next: Bubble[] = [];
  words.forEach((word, i) => {
    const current = existing.get(word.id);
    if (current) {
      current.radius = radii[i];
      if (!current.expanded) current.r = radii[i];
      next.push(current);
    } else {
      next.push(spawn(word.id, radii[i], state, next));
    }
  });
  state.bubbles = next;
  contain(state);
  return state;
}

export function resizeBubbles(state: BubbleState, bounds: Bounds, names: readonly string[]) {
  if (bounds.width === state.bounds.width && bounds.height === state.bounds.height) return state;
  const sx = state.bounds.width > 0 ? bounds.width / state.bounds.width : 1;
  const sy = state.bounds.height > 0 ? bounds.height / state.bounds.height : 1;
  state.bounds = { ...bounds };
  const radii = fitRadii(names, bounds, state.compact);
  state.bubbles.forEach((b, i) => {
    b.x *= sx;
    b.y *= sy;
    b.radius = radii[i] ?? b.radius;
    b.r = b.expanded ? Math.min(b.r, expandedRadius(bounds)) : b.radius;
  });
  contain(state);
  return state;
}

function contain(state: BubbleState) {
  const { width, height } = state.bounds;
  for (const b of state.bubbles) {
    const pad = b.r + WALL_PADDING;
    b.x = pad * 2 > width ? width / 2 : Math.min(width - pad, Math.max(pad, b.x));
    b.y = pad * 2 > height ? height / 2 : Math.min(height - pad, Math.max(pad, b.y));
  }
}

/**
 * Advances the simulation by dt seconds. `elapsed` drives the smooth noise
 * that steers each bubble, so headings drift without jumps.
 */
export function step(state: BubbleState, dt: number, elapsed: number, pointer?: Pointer) {
  if (dt <= 0) return state;
  const { width, height } = state.bounds;
  const bigRadius = expandedRadius(state.bounds);
  const ease = 1 - Math.exp(-dt * 7);

  for (const b of state.bubbles) {
    if (b.expanded) {
      b.x += (width / 2 - b.x) * ease;
      b.y += (height / 2 - b.y) * ease;
      b.r += (bigRadius - b.r) * ease;
      continue;
    }
    // Breathe slightly, and shrink back smoothly after being expanded.
    const breath = 1 + Math.sin(elapsed * 1.4 + b.phase * Math.PI * 2) * BREATH;
    const target = b.radius * breath;
    b.r = Math.abs(b.r - target) > b.radius * 0.1 ? b.r + (target - b.r) * ease : target;
    if (b.pinned) continue;

    // Rotate the heading by a smoothly varying amount: a random, continuous wander.
    const turn = noise1(b.seed * 97 + elapsed * 0.35) * 1.1 * dt;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const vx = b.vx * cos - b.vy * sin;
    const vy = b.vx * sin + b.vy * cos;
    b.vx = vx;
    b.vy = vy;

    if (pointer?.active) {
      const dx = b.x - pointer.x, dy = b.y - pointer.y;
      const d = Math.hypot(dx, dy);
      const reach = b.r + POINTER_RANGE;
      if (d < reach && d > 0.001) {
        const push = (1 - d / reach) ** 2 * 260 * dt;
        b.vx += (dx / d) * push;
        b.vy += (dy / d) * push;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }

  // Soft separation: overlapping bubbles push apart and trade their normal velocity.
  const list = state.bubbles;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const c = list[j];
      let dx = c.x - a.x, dy = c.y - a.y;
      let d = Math.hypot(dx, dy);
      const min = a.r + c.r + 2;
      if (d >= min) continue;
      if (d < 0.001) { dx = Math.cos((a.seed + c.seed) * 6.283); dy = Math.sin((a.seed + c.seed) * 6.283); d = 1; }
      const nx = dx / d, ny = dy / d;
      const overlap = min - d;
      const aFixed = a.pinned || a.expanded, cFixed = c.pinned || c.expanded;
      if (aFixed && cFixed) continue;
      const share = aFixed ? 0 : cFixed ? 1 : 0.5;
      // Free pairs ease apart; a fixed obstacle (opened or focused bubble) pushes out at once.
      const soft = aFixed || cFixed ? 1 : Math.min(1, dt * 12);
      a.x -= nx * overlap * share * soft;
      a.y -= ny * overlap * share * soft;
      c.x += nx * overlap * (1 - share) * soft;
      c.y += ny * overlap * (1 - share) * soft;
      const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (rel < 0) {
        if (!aFixed && !cFixed) {
          a.vx += rel * nx; a.vy += rel * ny;
          c.vx -= rel * nx; c.vy -= rel * ny;
        } else if (aFixed) {
          c.vx -= rel * nx * 2; c.vy -= rel * ny * 2;
        } else {
          a.vx += rel * nx * 2; a.vy += rel * ny * 2;
        }
      }
    }
  }

  for (const b of list) {
    if (b.expanded) continue;
    if (!b.pinned) {
      // Bounce off the walls of the game area.
      const pad = b.r + WALL_PADDING;
      if (b.x < pad) { b.x = pad; b.vx = Math.abs(b.vx); }
      else if (b.x > width - pad) { b.x = width - pad; b.vx = -Math.abs(b.vx); }
      if (b.y < pad) { b.y = pad; b.vy = Math.abs(b.vy); }
      else if (b.y > height - pad) { b.y = height - pad; b.vy = -Math.abs(b.vy); }
      // Drift back toward cruise speed, always within the speed limits.
      let speed = Math.hypot(b.vx, b.vy);
      if (speed < 0.001) {
        const angle = b.seed * Math.PI * 2 + elapsed;
        b.vx = Math.cos(angle); b.vy = Math.sin(angle); speed = 1;
      }
      const relaxed = speed + (b.speed - speed) * Math.min(1, dt * 0.8);
      const clamped = Math.min(MAX_SPEED, Math.max(MIN_SPEED, relaxed));
      b.vx *= clamped / speed;
      b.vy *= clamped / speed;
    }
  }
  contain(state);
  return state;
}

/**
 * A tidy, still layout for reduced motion: centred rows in a grid of equal
 * cells. Cells shrink if needed so every bubble fits without overlapping.
 * An expanded bubble sits centred on top.
 */
export function staticLayout(state: BubbleState) {
  const { width, height } = state.bounds;
  const list = state.bubbles.filter((b) => !b.expanded);
  const n = list.length;
  if (n) {
    let size = Math.max(...list.map((b) => b.radius)) * 2 + 8;
    let cols = 1;
    for (let attempt = 0; attempt < 80; attempt++) {
      cols = Math.max(1, Math.floor(width / size));
      if (Math.ceil(n / cols) * size <= height || size < 12) break;
      size *= 0.95;
    }
    const rows = Math.ceil(n / cols);
    const top = Math.max(0, (height - rows * size) / 2);
    list.forEach((b, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, n - row * cols);
      const left = (width - inRow * size) / 2;
      b.x = left + (i % cols) * size + size / 2;
      b.y = top + row * size + size / 2;
      b.r = Math.max(4, Math.min(b.radius, size / 2 - 4));
    });
  }
  const big = expandedRadius(state.bounds);
  for (const b of state.bubbles) {
    if (!b.expanded) continue;
    b.x = width / 2;
    b.y = height / 2;
    b.r = big;
  }
  return state;
}
