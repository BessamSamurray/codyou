import { useLanguage } from "@/hooks/use-language";
import type { DashboardPeriod } from "@/lib/dashboard-morning";

export function PeriodSelector({
  value,
  onChange,
}: {
  value: DashboardPeriod;
  onChange: (period: DashboardPeriod) => void;
}) {
  const { t } = useLanguage();
  const copy = t.dashboard.morning;
  const options: Array<{ value: DashboardPeriod; label: string }> = [
    { value: "today", label: copy.today },
    { value: "7d", label: copy.sevenDays },
    { value: "30d", label: copy.thirtyDays },
  ];

  return (
    <div
      role="group"
      aria-label={copy.periodLabel}
      className="inline-flex shrink-0 items-center rounded-full bg-surface-container-low p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-3 py-1.5 font-body text-label-sm transition-colors duration-state-change ${
            value === option.value
              ? "bg-surface-container-lowest font-headline text-label-md text-primary shadow-sm"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
