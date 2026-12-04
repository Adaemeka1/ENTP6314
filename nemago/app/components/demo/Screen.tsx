"use client";

import { useEffect, useRef } from "react";

// What to point at: `find` picks the element inside the screen. `tap` shows a click.
export type Focus = {
  key: string;
  find: (root: HTMLElement) => Element | null | undefined;
  tap?: boolean;
  // The element is pinned (the sticky top bar), so don't scroll to it.
  fixed?: boolean;
} | null;

// A framed, scrollable app screen with the highlight ring and pointer on top.
// It scrolls itself so the highlighted element is always in view.
export function Screen({
  focus,
  page = "",
  contentRef,
  overlay,
  children,
}: {
  focus: Focus;
  // Changing this jumps back to the top (a new screen of the app).
  page?: string;
  contentRef?: React.RefObject<HTMLDivElement | null>;
  overlay?: React.ReactNode;
  children: React.ReactNode;
}) {
  const view = useRef<HTMLDivElement>(null);
  const own = useRef<HTMLDivElement>(null);
  const content = contentRef ?? own;
  const ring = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const focusRef = useRef<Focus>(focus);
  focusRef.current = focus;

  useEffect(() => {
    if (view.current) view.current.scrollTop = 0;
  }, [page]);

  useEffect(() => {
    let frame = 0;
    let x = -1;
    let y = -1;
    const step = () => {
      frame = requestAnimationFrame(step);
      const box = view.current;
      const root = content.current;
      if (!box || !root || !ring.current || !pointer.current) return;
      const f = focusRef.current;
      const el = f ? f.find(root) : null;
      if (!f || !el) {
        ring.current.style.opacity = "0";
        pointer.current.style.opacity = "0";
        return;
      }
      const b = box.getBoundingClientRect();
      const e = el.getBoundingClientRect();
      // The whole stage is scaled to fit the window, so convert back to unscaled pixels.
      const scale = b.width / box.offsetWidth || 1;
      const top = (e.top - b.top) / scale;
      const left = (e.left - b.left) / scale;
      const width = e.width / scale;
      const height = e.height / scale;

      if (!f.fixed) {
        const margin = Math.max(14, (box.clientHeight - height) / 2);
        const max = box.scrollHeight - box.clientHeight;
        const target = Math.min(max, Math.max(0, box.scrollTop + top - margin));
        const gap = target - box.scrollTop;
        box.scrollTop = Math.abs(gap) < 8 ? target : box.scrollTop + gap * 0.14;
      }

      const pad = 5;
      const ringTop = Math.max(2, top - pad);
      const ringLeft = Math.max(2, left - pad);
      const ringWidth = Math.min(box.clientWidth - ringLeft - 2, width + pad * 2);
      const ringHeight = Math.min(box.clientHeight - ringTop - 2, height + pad * 2);
      Object.assign(ring.current.style, {
        opacity: "1",
        transform: `translate(${ringLeft}px, ${ringTop}px)`,
        width: ringWidth + "px",
        height: Math.max(0, ringHeight) + "px",
      });

      const toX = ringLeft + ringWidth * 0.7;
      const toY = Math.min(box.clientHeight - 28, ringTop + ringHeight * 0.65);
      x = x < 0 ? toX : x + (toX - x) * 0.16;
      y = y < 0 ? toY : y + (toY - y) * 0.16;
      pointer.current.style.opacity = "1";
      pointer.current.style.transform = `translate(${x}px, ${y}px)`;
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [content]);

  return (
    <div className="demo-screen">
      <div ref={view} className="demo-view">
        <div ref={content}>{children}</div>
      </div>
      {overlay}
      <div ref={ring} className="demo-ring" aria-hidden="true" />
      <div ref={pointer} className={"demo-pointer" + (focus?.tap ? " demo-pointer-tap" : "")} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="30" height="30">
          <path d="M4 2l16 9-7 1.6L9.4 20z" fill="#0f172a" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

// ---- Small helpers for driving the real forms (nothing is ever submitted) ----

export const q = (selector: string) => (root: HTMLElement) => root.querySelector(selector);

export const byText = (selector: string, text: string) => (root: HTMLElement) =>
  Array.from(root.querySelectorAll(selector)).find((el) => el.textContent?.includes(text));

export const field = (label: string) => (root: HTMLElement) =>
  Array.from(root.querySelectorAll("label"))
    .find((el) => el.textContent?.trim().startsWith(label))
    ?.querySelector("input, textarea, select");

// Puts text into a React field the same way typing would.
export function setValue(el: Element | null | undefined, value: string) {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return;
  if (el.value === value) return;
  const proto = Object.getPrototypeOf(el) as object;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

// The part of `text` that has been "typed" between two times.
export function typed(text: string, t: number, from: number, to: number) {
  const done = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return text.slice(0, Math.round(done * text.length));
}

export function tick(el: Element | null | undefined) {
  if (el instanceof HTMLInputElement && !el.checked) el.click();
}
