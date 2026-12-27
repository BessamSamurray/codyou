import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Sparkline } from "./sparkline";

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
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 font-body text-label-sm tabular-nums ${
        positive
          ? "bg-success-container text-on-success-container"
          : "bg-error-container text-on-error-container"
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
  values,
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
  values: number[];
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
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 font-body text-label-md leading-snug text-on-surface-variant">
          {label}
        </h3>
        <Sparkline values={values} color={color} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
        <span className="font-headline text-headline-md text-on-surface tabular-nums">{value}</span>
        {showTrend && <TrendBadge value={trend} title={title} goodWhenDown={goodWhenDown} />}
      </div>
      {secondary && (
        <p className="font-body text-body-md text-on-surface-variant tabular-nums">{secondary}</p>
      )}
    </>
  );

  const className =
    "flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-4 transition-colors hover:bg-surface-container-low";
  if (to) {
    return (
      <Link to={to} onClick={onClick} className={className}>
        {content}
      </Link>
    );
  }
  return <article className={className}>{content}</article>;
}
