import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import type { AttentionItem } from "@/lib/dashboard-morning";

const TONE_CLASS: Record<AttentionItem["tone"], string> = {
  amber: "bg-warning-container text-on-warning-container",
  peach: "bg-warning-container text-on-warning-container",
  red: "bg-error-container text-on-error-container",
  neutral: "bg-surface-container text-on-surface-variant",
};

export function AttentionCard({ item }: { item: AttentionItem }) {
  const { t } = useLanguage();
  const isZero = item.count === 0;

  return (
    <article
      data-tone={item.tone}
      className={`flex min-h-[132px] flex-col justify-between gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-4 ${isZero ? "opacity-70 text-on-surface-variant" : ""}`}
    >
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {isZero ? <Check className="h-6 w-6 text-success" aria-hidden="true" /> : item.count}
          </p>
          <p className="mt-0.5 truncate font-body text-label-md text-on-surface-variant">
            {isZero ? t.dashboard.morning.allClear : item.label}
          </p>
          {!isZero && item.detail && (
            <p className="mt-1 truncate font-body text-label-sm text-on-surface-variant">
              {item.detail}
            </p>
          )}
        </div>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            isZero ? "bg-surface-container text-on-surface-variant" : TONE_CLASS[item.tone]
          }`}
        >
          {isZero ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <span className="material-symbols-outlined text-[19px]">{item.icon}</span>
          )}
        </span>
      </div>
      {isZero ? (
        <span className="font-body text-label-sm text-on-surface-variant">
          {t.dashboard.morning.allClear}
        </span>
      ) : (
        <Link
          to={item.to}
          className="w-fit font-headline text-label-md text-primary transition-colors hover:text-success"
        >
          {item.actionLabel}
        </Link>
      )}
    </article>
  );
}
