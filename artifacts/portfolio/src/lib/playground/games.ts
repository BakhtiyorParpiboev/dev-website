import type { Message } from "../translations.ts";

export type Game = { slug: string; path: string; title: Message; description: Message };

/** Games listed on /playground. Each game is code, so this list is not editable content. */
export const GAMES: readonly Game[] = [
  {
    slug: "word-bubbles",
    path: "/playground/word-bubbles",
    title: "Word Bubbles",
    description: "Software engineering terms I've learned, floating as bubbles. Tap one to see what it means.",
  },
];
