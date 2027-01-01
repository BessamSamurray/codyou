import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { getHeaderTips } from "@/lib/header-tips";
import { cn } from "@/lib/utils";

const ROTATE_INTERVAL_MS = 6000;

interface HeaderTipsProps {
  className?: string;
}

/**
 * Rotating merchant-tool tip for the dashboard header. Takes the headline
 * slot; the store name stays as the subtitle beneath it.
 */
export function HeaderTips({ className }: HeaderTipsProps) {
  const { lang } = useLanguage();
  const tips = getHeaderTips(lang);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
    if (tips.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % tips.length),
      ROTATE_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [tips]);

  const tip = tips[index] ?? tips[0] ?? "";

  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <span
        className="material-symbols-outlined shrink-0 text-[13px] text-primary"
        aria-hidden="true"
      >
        lightbulb
      </span>
      <span data-header-tip key={index} className="min-w-0 truncate animate-tip-fade">
        {tip}
      </span>
    </span>
  );
}
