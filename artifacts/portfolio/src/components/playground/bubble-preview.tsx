import { useEffect, useRef } from "react";
import { colorForId } from "@/lib/playground/colors";
import { createBubbles, resizeBubbles, staticLayout, step, syncBubbles, type BubbleState } from "@/lib/playground/bubble-physics";

const MAX_PREVIEW = 12;

/** A small, decorative, non-interactive copy of the Word Bubbles arena for the game card. */
export function BubblePreview({ words }: { words: readonly { id: number; name: string }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<number, HTMLSpanElement>());
  const state = useRef<BubbleState | null>(null);
  const shown = words.slice(0, MAX_PREVIEW);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const refresh = useRef<() => void>(() => {});
  const key = shown.map((w) => `${w.id}:${w.name}`).join("|");

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, previous = 0, elapsed = 0, visible = true;

    const paint = () => {
      for (const b of state.current?.bubbles ?? []) {
        const node = nodes.current.get(b.id);
        if (!node) continue;
        const size = Math.round(b.radius * 2);
        if (node.dataset.size !== String(size)) {
          node.dataset.size = String(size);
          node.style.width = node.style.height = `${size}px`;
          node.style.fontSize = `${Math.max(7, Math.min(11, b.radius * 0.36)).toFixed(1)}px`;
        }
        node.style.transform = `translate3d(${(b.x - b.radius).toFixed(2)}px, ${(b.y - b.radius).toFixed(2)}px, 0) scale(${(b.r / b.radius).toFixed(4)})`;
      }
    };
    const ensure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const bounds = { width: rect.width, height: rect.height };
      if (!state.current) state.current = createBubbles(shownRef.current, bounds, 7, true);
      else resizeBubbles(state.current, bounds, shownRef.current.map((w) => w.name));
      return state.current;
    };
    const animate = (now: number) => {
      frame = 0;
      if (motion.matches || !visible || document.hidden) { previous = 0; return; }
      const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
      previous = now;
      elapsed += dt;
      if (state.current) { step(state.current, dt, elapsed); paint(); }
      frame = requestAnimationFrame(animate);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      const s = ensure();
      if (!s) return;
      if (motion.matches) staticLayout(s);
      paint();
      if (!motion.matches && visible && !document.hidden) frame = requestAnimationFrame(animate);
    };
    refresh.current = () => {
      const s = ensure();
      if (!s) return;
      if (motion.matches) staticLayout(s);
      paint();
    };
    const resize = new ResizeObserver(() => refresh.current());
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    resize.observe(el);
    intersection.observe(el);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      refresh.current = () => {};
    };
  }, []);

  useEffect(() => {
    if (state.current) syncBubbles(state.current, shownRef.current);
    refresh.current();
  }, [key]);

  return (
    <div ref={box} aria-hidden="true" className="bubble-preview">
      {shown.map((word) => (
        <span
          key={word.id}
          ref={(node) => { if (node) nodes.current.set(word.id, node); else nodes.current.delete(word.id); }}
          className={`bubble-mini bubble-color-${colorForId(word.id)}`}
        >
          <span>{word.name}</span>
        </span>
      ))}
    </div>
  );
}
