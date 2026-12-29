import { useCallback, useEffect, useRef, type CSSProperties } from "react";
import { X } from "lucide-react";
import type { PlaygroundWord } from "@workspace/api-client-react";
import { usePreferences } from "@/lib/preferences";
import { colorForId } from "@/lib/playground/colors";
import {
  createBubbles, expandedRadius, resizeBubbles, staticLayout, step, syncBubbles,
  type BubbleState, type Pointer,
} from "@/lib/playground/bubble-physics";

export type ArenaMode = "play" | "edit" | "delete";

type Props = {
  words: readonly PlaygroundWord[];
  mode: ArenaMode;
  /** Ids matching the search, or null when no search is active. */
  matches: Set<number> | null;
  expandedId: number | null;
  onExpand: (id: number | null) => void;
  onPick: (word: PlaygroundWord) => void;
  label: string;
};

const SEED = 20261230;

/** Writes position and size straight to the DOM; React renders only content. */
function paint(state: BubbleState, nodes: Map<number, HTMLDivElement>) {
  const big = expandedRadius(state.bounds);
  for (const b of state.bubbles) {
    const el = nodes.get(b.id);
    if (!el) continue;
    const half = b.expanded ? big : b.radius;
    const size = Math.round(half * 2);
    if (el.dataset.size !== String(size)) {
      el.dataset.size = String(size);
      el.style.width = el.style.height = `${size}px`;
      el.style.setProperty("--bubble-font", `${Math.max(11, Math.min(19, b.radius * 0.29)).toFixed(1)}px`);
    }
    const scale = b.r / half;
    el.style.transform = `translate3d(${(b.x - half).toFixed(2)}px, ${(b.y - half).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    el.style.zIndex = b.expanded ? "3" : "1";
  }
}

export function BubbleArena({ words, mode, matches, expandedId, onExpand, onPick, label }: Props) {
  const { t } = usePreferences();
  const arena = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<number, HTMLDivElement>());
  const faces = useRef(new Map<number, HTMLButtonElement>());
  const state = useRef<BubbleState | null>(null);
  const wordsRef = useRef(words);
  wordsRef.current = words;
  const reduced = useRef(false);
  // Lets the effects below repaint once when motion is off or paused.
  const refresh = useRef<() => void>(() => {});

  // Animation loop, observers and listeners; set up once and fully cleaned up.
  useEffect(() => {
    const el = arena.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = motion.matches;
    const pointer: Pointer = { x: 0, y: 0, active: false };
    let frame = 0, previous = 0, elapsed = 0, visible = true;

    const ensure = () => {
      const rect = el.getBoundingClientRect();
      const bounds = { width: rect.width, height: rect.height };
      if (bounds.width <= 0 || bounds.height <= 0) return null;
      if (!state.current) state.current = createBubbles(wordsRef.current, bounds, SEED);
      else resizeBubbles(state.current, bounds, wordsRef.current.map((w) => w.name));
      return state.current;
    };

    const still = () => {
      const s = ensure();
      if (!s) return;
      staticLayout(s);
      paint(s, nodes.current);
    };

    const animate = (now: number) => {
      frame = 0;
      if (reduced.current || !visible || document.hidden) { previous = 0; return; }
      const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
      previous = now;
      elapsed += dt;
      const s = state.current;
      if (s) { step(s, dt, elapsed, pointer); paint(s, nodes.current); }
      frame = requestAnimationFrame(animate);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      reduced.current = motion.matches;
      if (!ensure()) return;
      if (reduced.current) still();
      else {
        paint(state.current!, nodes.current);
        if (visible && !document.hidden) frame = requestAnimationFrame(animate);
      }
    };
    refresh.current = () => {
      const s = ensure();
      if (!s) return;
      if (reduced.current) still(); else paint(s, nodes.current);
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = el.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = true;
    };
    const leave = () => { pointer.active = false; };

    const resize = new ResizeObserver(() => refresh.current());
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    resize.observe(el);
    intersection.observe(el);
    el.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      refresh.current = () => {};
    };
  }, []);

  // Keep bubbles in place when words are added, edited or removed.
  useEffect(() => {
    if (state.current) syncBubbles(state.current, words);
    refresh.current();
  }, [words]);

  useEffect(() => {
    for (const b of state.current?.bubbles ?? []) b.expanded = b.id === expandedId;
    refresh.current();
  }, [expandedId, words]);

  // Esc closes an opened bubble and returns focus to it.
  useEffect(() => {
    if (expandedId === null) return;
    const id = expandedId;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      onExpand(null);
      faces.current.get(id)?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expandedId, onExpand]);

  const pin = useCallback((id: number, pinned: boolean) => {
    const b = state.current?.bubbles.find((x) => x.id === id);
    if (b) b.pinned = pinned;
  }, []);

  return (
    <div
      ref={arena}
      role="group"
      aria-label={label}
      data-mode={mode}
      className="bubble-arena"
      onClick={(event) => { if (event.target === event.currentTarget && expandedId !== null) onExpand(null); }}
    >
      {words.map((word) => {
        const expanded = word.id === expandedId && mode === "play";
        const match = matches?.has(word.id);
        const detailId = `bubble-detail-${word.id}`;
        return (
          <div
            key={word.id}
            ref={(node) => { if (node) nodes.current.set(word.id, node); else nodes.current.delete(word.id); }}
            className={`bubble bubble-color-${colorForId(word.id)}${expanded ? " is-expanded" : ""}${matches ? (match ? " is-match" : " is-dim") : ""}`}
            style={{ "--shake-delay": `${-((word.id * 137) % 400)}ms` } as CSSProperties}
          >
            <button
              type="button"
              ref={(node) => { if (node) faces.current.set(word.id, node); else faces.current.delete(word.id); }}
              className="bubble-face"
              data-testid={`bubble-${word.id}`}
              aria-expanded={mode === "play" ? expanded : undefined}
              aria-controls={expanded ? detailId : undefined}
              aria-label={mode === "edit" ? `${t("Edit")}: ${word.name}` : mode === "delete" ? `${t("Delete")}: ${word.name}` : undefined}
              onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) pin(word.id, true); }}
              onBlur={() => pin(word.id, false)}
              onClick={() => {
                if (mode !== "play") { onPick(word); return; }
                onExpand(expanded ? null : word.id);
              }}
            >
              <span className="bubble-name">{word.name}</span>
            </button>
            {expanded && (
              <div id={detailId} className="bubble-detail" role="region" aria-label={word.name}>
                <p className="bubble-description">{word.description}</p>
                <button
                  type="button"
                  className="bubble-close"
                  aria-label={t("Close")}
                  onClick={() => { onExpand(null); faces.current.get(word.id)?.focus({ preventScroll: true }); }}
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
