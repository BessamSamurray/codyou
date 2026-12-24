import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TourStep {
  target: string; // CSS selector
  title: string;
  description: string;
  placement?: "top" | "bottom" | "left" | "right";
}

interface ProductTourProps {
  steps: TourStep[];
  storageKey: string;
  onComplete?: () => void;
}

export function ProductTour({ steps, storageKey, onComplete }: ProductTourProps) {
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey) === "1") return;
    } catch {
      return;
    }
    // Delay to let the page render
    const timer = setTimeout(() => setOpen(true), 800);
    return () => clearTimeout(timer);
  }, [storageKey]);

  const measure = useCallback(() => {
    if (!open || current >= steps.length) return;
    const el = document.querySelector(steps[current]?.target ?? "");
    if (el) {
      setRect(el.getBoundingClientRect());
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      setRect(null);
    }
  }, [open, current, steps]);

  useEffect(() => {
    if (!open) return;
    measure();
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [open, measure]);

  const finish = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // ignore
    }
    onComplete?.();
  }, [storageKey, onComplete]);

  const next = () => {
    if (current + 1 >= steps.length) finish();
    else setCurrent((c) => c + 1);
  };
  const back = () => setCurrent((c) => Math.max(0, c - 1));

  if (!open || steps.length === 0) return null;

  const step = steps[current]!;
  const isLast = current + 1 >= steps.length;

  return createPortal(
    <div ref={overlayRef} className="fixed inset-0 z-[9999]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={finish} />

      {/* Spotlight */}
      {rect && (
        <div
          className="absolute rounded-lg ring-4 ring-primary/60 transition-all duration-300"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.45)",
          }}
        />
      )}

      {/* Card */}
      <div
        className={cn(
          "absolute max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl",
          "transition-all duration-300",
        )}
        style={{
          top: rect
            ? Math.min(rect.bottom + 12, window.innerHeight - 260)
            : window.innerHeight / 2 - 100,
          left: rect
            ? Math.max(16, Math.min(rect.left, window.innerWidth - 384))
            : window.innerWidth / 2 - 192,
        }}
      >
        <p className="font-body text-label-sm text-on-surface-variant">
          {current + 1} / {steps.length}
        </p>
        <h3 className="mt-1 font-headline text-title-lg text-on-surface">{step.title}</h3>
        <p className="mt-2 font-body text-body-md text-on-surface-variant">{step.description}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="text-xs text-on-surface-variant underline"
          >
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            {current > 0 && (
              <Button variant="outline" size="sm" onClick={back}>
                Back
              </Button>
            )}
            <Button size="sm" onClick={next}>
              {isLast ? "Finish" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
