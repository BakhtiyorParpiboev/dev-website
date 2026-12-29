import type { Message } from "../translations.ts";
import { BUBBLE_COLORS, type BubbleColor } from "./colors.ts";

/** Word-count thresholds for Word Bubbles levels, lowest first. */
export const LEVELS: readonly { min: number; title: Message }[] = [
  { min: 0, title: "Hello, World" },
  { min: 3, title: "Junior Debugger" },
  { min: 7, title: "Commit Crafter" },
  { min: 12, title: "Code Reviewer" },
  { min: 20, title: "API Artisan" },
  { min: 30, title: "Refactor Ranger" },
  { min: 45, title: "Merge Conflict Survivor" },
  { min: 60, title: "System Designer" },
  { min: 80, title: "Tech Lead" },
  { min: 100, title: "Principal Architect" },
  { min: 150, title: "10x Legend" },
];

export type LevelInfo = {
  /** 1-based level number. */
  level: number;
  title: Message;
  min: number;
  color: BubbleColor;
  next: { level: number; title: Message; min: number } | null;
  /** Progress from this level's threshold to the next, 0–1 (1 at the top level). */
  progress: number;
};

export function getLevel(count: number): LevelInfo {
  const words = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  let index = 0;
  for (let i = 0; i < LEVELS.length; i++) if (words >= LEVELS[i].min) index = i;
  const current = LEVELS[index];
  const upcoming = LEVELS[index + 1];
  return {
    level: index + 1,
    title: current.title,
    min: current.min,
    color: BUBBLE_COLORS[index % BUBBLE_COLORS.length],
    next: upcoming ? { level: index + 2, title: upcoming.title, min: upcoming.min } : null,
    progress: upcoming ? (words - current.min) / (upcoming.min - current.min) : 1,
  };
}
