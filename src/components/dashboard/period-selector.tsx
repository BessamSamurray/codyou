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
      className="inline-flex shrink-0 items-center rounded-full border border-black/[0.05] bg-surface-container p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-3.5 py-1 text-[12px] transition-all ${
            value === option.value
              ? "bg-white font-semibold text-on-surface shadow-xs"
              : "font-medium text-[#424245] hover:text-on-surface"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
