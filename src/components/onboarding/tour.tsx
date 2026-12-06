"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TourStep } from "./steps";

type Rect = { top: number; left: number; width: number; height: number };

type Position = {
  top: number;
  left: number;
  width: number;
  placement: "top" | "bottom" | "left" | "right" | "center";
  caretX: number;
  caretY: number;
};

const PAD = 6;
const GAP = 14;
const MARGIN = 16;

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    Number(style.opacity) > 0
  );
}

function findTarget(name?: string): HTMLElement | null {
  if (!name) return null;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return nodes.find(isVisible) ?? null;
}

function computePosition(rect: Rect | null, cardHeight: number): Position {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(380, vw - MARGIN * 2);
  const centeredLeft = Math.max(MARGIN, vw / 2 - width / 2);
  const centeredTop = Math.max(MARGIN, vh / 2 - cardHeight / 2);

  if (!rect) {
    return {
      top: centeredTop,
      left: centeredLeft,
      width,
      placement: "center",
      caretX: width / 2,
      caretY: cardHeight / 2,
    };
  }

  const bottom = rect.top + rect.height;
  const targetCenterX = rect.left + rect.width / 2;
  const targetCenterY = rect.top + rect.height / 2;
  const clampTop = (value: number) => Math.max(MARGIN, Math.min(vh - cardHeight - MARGIN, value));

  // Sidebar items look best with the card to their right; header/bottom nav
  // items look best above or below.
  if (rect.left < vw * 0.35 && rect.top < vh * 0.7 && rect.left + rect.width + GAP + width + MARGIN <= vw) {
    const top = clampTop(targetCenterY - cardHeight / 2);
    return {
      top,
      left: rect.left + rect.width + GAP,
      width,
      placement: "right",
      caretX: width / 2,
      caretY: Math.max(20, Math.min(cardHeight - 20, targetCenterY - top)),
    };
  }

  const spaceBelow = vh - bottom;
  const spaceAbove = rect.top;
  let placement: "top" | "bottom" = "bottom";
  let top = bottom + GAP;

  if (spaceBelow < cardHeight + GAP + MARGIN && spaceAbove > spaceBelow) {
    placement = "top";
    top = rect.top - cardHeight - GAP;
  }
  if (top < MARGIN || top + cardHeight + MARGIN > vh) {
    top = centeredTop;
    placement = "bottom";
  }

  const left = Math.max(MARGIN, Math.min(vw - width - MARGIN, targetCenterX - width / 2));
  const caretX = Math.max(20, Math.min(width - 20, targetCenterX - left));

  return { top, left, width, placement, caretX, caretY: cardHeight / 2 };
}

export function OnboardingTour({
  steps,
  userId,
  showOnMount,
}: {
  steps: TourStep[];
  userId: string;
  showOnMount: boolean;
}) {
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [pos, setPos] = useState<Position | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const storageKey = `rentease-tour-v1-${userId}`;
  const step = steps[index];

  const finish = useCallback(() => {
    setActive(false);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Storage can be unavailable in private modes; the server flag is primary.
    }
    void apiFetch("/api/onboarding", { method: "POST" }).catch(() => {
      // Best effort: the local flag prevents a repeated prompt this session.
    });
  }, [storageKey]);

  const start = useCallback(() => {
    setIndex(0);
    setRect(null);
    setPos(null);
    setActive(true);
  }, []);

  const next = useCallback(() => {
    if (index >= steps.length - 1) {
      finish();
      return;
    }
    setIndex(index + 1);
  }, [index, steps.length, finish]);

  const back = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
  }, []);

  useEffect(() => {
    if (!showOnMount) return;
    let completed = false;
    try {
      completed = localStorage.getItem(storageKey) === "1";
    } catch {
      // Ignore storage errors.
    }
    if (completed) return;
    const timer = window.setTimeout(start, 900);
    return () => window.clearTimeout(timer);
  }, [showOnMount, storageKey, start]);

  useEffect(() => {
    const onStart = () => start();
    window.addEventListener("rentease:start-tour", onStart);
    return () => window.removeEventListener("rentease:start-tour", onStart);
  }, [start]);

  useEffect(() => {
    if (!active) return;
    const el = findTarget(steps[index]?.target);
    if (!el) {
      setRect(null);
      return;
    }
    el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
    let raf = 0;
    const measure = () => setRect(el.getBoundingClientRect());
    measure();
    const settle = window.setTimeout(measure, 320);
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.clearTimeout(settle);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [active, index, steps]);

  useLayoutEffect(() => {
    if (!active) return;
    const card = cardRef.current;
    if (!card) return;
    const update = () => {
      const next = computePosition(rect, card.offsetHeight);
      setPos((prev) =>
        prev &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.placement === next.placement &&
        prev.caretX === next.caretX &&
        prev.caretY === next.caretY
          ? prev
          : next,
      );
    };
    update();
    // Step copy changes the card height; keep the card inside the viewport.
    const observer = new ResizeObserver(update);
    observer.observe(card);
    return () => observer.disconnect();
  }, [active, rect, index]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, finish, next, back]);

  useEffect(() => {
    if (active) cardRef.current?.focus({ preventScroll: true });
  }, [active, index]);

  if (!active) return null;

  const spotlight = rect
    ? {
        top: rect.top - PAD,
        left: rect.left - PAD,
        width: rect.width + PAD * 2,
        height: rect.height + PAD * 2,
      }
    : null;
  const dim = "absolute bg-navy-950/60";

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      {spotlight ? (
        <>
          <div className={dim} style={{ top: 0, left: 0, right: 0, height: Math.max(0, spotlight.top) }} />
          <div
            className={dim}
            style={{
              top: spotlight.top,
              left: 0,
              width: Math.max(0, spotlight.left),
              height: spotlight.height,
            }}
          />
          <div
            className={dim}
            style={{
              top: spotlight.top,
              left: spotlight.left + spotlight.width,
              right: 0,
              height: spotlight.height,
            }}
          />
          <div
            className={dim}
            style={{ top: spotlight.top + spotlight.height, left: 0, right: 0, bottom: 0 }}
          />
          <div
            className="pointer-events-none absolute rounded-xl ring-2 ring-brand-400 ring-offset-2 ring-offset-navy-950/60"
            style={spotlight}
          />
          <div className="absolute" style={spotlight} onClick={(event) => event.stopPropagation()} />
        </>
      ) : (
        <div className={dim} style={{ inset: 0 }} />
      )}

      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={step.title}
        className={cn(
          "absolute rounded-2xl border border-navy-100 bg-white p-5 shadow-2xl outline-none transition-opacity duration-150 dark:border-navy-700 dark:bg-navy-900",
          pos ? "opacity-100" : "opacity-0",
        )}
        style={{
          top: pos?.top ?? -9999,
          left: pos?.left ?? -9999,
          width: pos?.width ?? 360,
        }}
      >
        {pos && pos.placement !== "center" ? (
          <span
            aria-hidden
            className={cn(
              "absolute h-3 w-3 rotate-45 border-navy-100 bg-white dark:border-navy-700 dark:bg-navy-900",
              pos.placement === "bottom" && "-top-1.5 border-l border-t",
              pos.placement === "top" && "-bottom-1.5 border-b border-r",
              pos.placement === "right" && "-left-1.5 border-b border-l",
              pos.placement === "left" && "-right-1.5 border-t border-r",
            )}
            style={
              pos.placement === "left" || pos.placement === "right"
                ? { top: pos.caretY - 6 }
                : { left: pos.caretX - 6 }
            }
          />
        ) : null}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {step.eyebrow ? (
              <span className="inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                {step.eyebrow}
              </span>
            ) : null}
            <h2 className="mt-2 text-base font-semibold text-navy-900 dark:text-white">{step.title}</h2>
          </div>
          <button
            type="button"
            onClick={finish}
            aria-label="Close tour"
            className="rounded-lg p-1 text-navy-400 transition hover:bg-navy-100 hover:text-navy-700 dark:hover:bg-navy-800 dark:hover:text-navy-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-navy-500 dark:text-navy-300">{step.body}</p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-navy-400">
            {index + 1} of {steps.length}
          </span>
          <div className="flex items-center gap-2">
            {index > 0 ? (
              <Button variant="outline" size="sm" onClick={back}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            ) : null}
            {index < steps.length - 1 ? (
              <Button size="sm" onClick={next}>
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button size="sm" onClick={finish}>
                <Check className="h-4 w-4" /> Got it
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4 h-1 overflow-hidden rounded-full bg-navy-100 dark:bg-navy-700">
          <div
            className="h-full rounded-full bg-brand-500 transition-all duration-300"
            style={{ width: `${((index + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
