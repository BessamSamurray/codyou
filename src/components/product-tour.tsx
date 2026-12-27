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

export interface TourLabels {
  skip: string;
  back: string;
  next: string;
  finish: string;
}

interface ProductTourProps {
  steps: TourStep[];
  labels: TourLabels;
  storageKey: string;
  onComplete?: () => void;
}

const COMPACT_QUERY = "(max-width: 639px)";

export function ProductTour({ steps, labels, storageKey, onComplete }: ProductTourProps) {
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [compact, setCompact] = useState(false);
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

  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia(COMPACT_QUERY);
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [open]);

  const measure = useCallback(() => {
    if (!open || current >= steps.length) return;
    // Prefer the first visible match: the same selector may hit a desktop rail
    // that is display:none on phones (and vice versa).
    const el = Array.from(document.querySelectorAll(steps[current]?.target ?? "")).find((node) => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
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
  const cardOnTop = rect ? rect.top + rect.height / 2 > window.innerHeight / 2 : false;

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

      {/* Card: bottom sheet on phones, anchored near the target on larger screens */}
      <div
        className={cn(
          "rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl",
          "transition-all duration-300",
          compact
            ? `fixed inset-x-3 ${cardOnTop ? "top-3" : "bottom-3"}`
            : "absolute w-96 max-w-[calc(100vw-2rem)]",
        )}
        style={
          compact
            ? undefined
            : {
                top: rect
                  ? Math.min(rect.bottom + 12, window.innerHeight - 260)
                  : window.innerHeight / 2 - 100,
                left: rect
                  ? Math.max(16, Math.min(rect.left, window.innerWidth - 400))
                  : window.innerWidth / 2 - 192,
              }
        }
      >
        <p className="font-body text-label-sm text-on-surface-variant" dir="ltr">
          {current + 1} / {steps.length}
        </p>
        <h3 className="mt-1 font-headline text-title-lg text-on-surface">{step.title}</h3>
        <p className="mt-2 font-body text-body-md text-on-surface-variant">{step.description}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="inline-flex min-h-11 items-center text-xs text-on-surface-variant underline"
          >
            {labels.skip}
          </button>
          <div className="flex items-center gap-2">
            {current > 0 && (
              <Button variant="outline" size="sm" onClick={back}>
                {labels.back}
              </Button>
            )}
            <Button size="sm" onClick={next}>
              {isLast ? labels.finish : labels.next}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
