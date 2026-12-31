import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

function trendText(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function TrendBadge({
  value,
  title,
  goodWhenDown = false,
}: {
  value: number;
  title: string;
  goodWhenDown?: boolean;
}) {
  const positive = goodWhenDown ? value <= 0 : value >= 0;
  return (
    <span
      dir="ltr"
      title={title}
      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
        positive ? "bg-[#ECFDF5] text-[#065F46]" : "bg-[#FEF2F2] text-[#B91C1C]"
      }`}
    >
      {trendText(value)}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  trend,
  color,
  title,
  showTrend = true,
  secondary,
  goodWhenDown = false,
  to,
  onClick,
}: {
  label: string;
  value: ReactNode;
  trend: number;
  color: string;
  title: string;
  showTrend?: boolean;
  secondary?: string | undefined;
  goodWhenDown?: boolean;
  to?: string;
  onClick?: (() => void) | undefined;
}) {
  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[12px] font-medium text-on-surface-variant">
          {label}
        </span>
        <span
          className="h-1 w-6 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-[22px] font-bold text-on-surface tabular-nums">
          {value}
        </span>
        {showTrend && <TrendBadge value={trend} title={title} goodWhenDown={goodWhenDown} />}
      </div>
      {secondary && <span className="text-[11px] text-on-surface-variant">{secondary}</span>}
    </>
  );

  const className = "apple-card flex flex-col justify-between gap-3 rounded-2xl p-4";
  if (to) {
    return (
      <Link to={to} onClick={onClick} className={className}>
        {content}
      </Link>
    );
  }
  return <article className={className}>{content}</article>;
}
