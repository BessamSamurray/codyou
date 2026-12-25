import { useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import { formatDA, type Lang } from "@/lib/coddz";
import {
  ALGERIA_MAP_HEIGHT,
  ALGERIA_MAP_MIN_X,
  ALGERIA_MAP_MIN_Y,
  ALGERIA_MAP_VIEWBOX,
  ALGERIA_MAP_WIDTH,
  ALGERIA_WILAYA_SHAPES,
  type AlgeriaWilayaShape,
} from "@/lib/algeria-wilayas-svg";

export type WilayaMapMetric = "orders" | "revenue" | "deliveryRate" | "returnRate";

export interface AlgeriaWilayaMapRow {
  code: string;
  name: string;
  orders: number;
  revenue: number;
  delivered: number;
  returned: number;
  clients: number;
  deliveryRate: number;
  returnRate: number;
}

export interface AlgeriaWilayaMapLabels {
  mapLabels: { ariaLabel: string };
  orders: string;
  revenue: string;
  deliveryRate: string;
  returnRate: string;
  delivered: string;
  returned: string;
  clients: string;
  hint: string;
  noOrders: string;
}

const SHAPE_BY_CODE = new Map<string, AlgeriaWilayaShape>(
  ALGERIA_WILAYA_SHAPES.map((shape) => [shape.code, shape]),
);

const EMPTY_FILL = "#e9eee5";
const GREEN_COLORS = ["#cfe4c5", "#a9cf99", "#7fb772", "#549b58", "#2b7a47", "#14532d"] as const;
const RETURN_COLORS = ["#e8f0df", "#f3e3a9", "#f3c06b", "#e58f4c", "#cc5a3a", "#9f2424"] as const;
const LABEL_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, -28],
  [0, 28],
  [34, 0],
  [-34, 0],
  [34, -28],
  [-34, -28],
  [34, 28],
  [-34, 28],
  [0, -54],
  [0, 54],
  [58, 0],
  [-58, 0],
];
const LABEL_HEIGHT = 24;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function mixHex(from: string, to: string, t: number) {
  const parse = (hex: string) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const [ar, ag, ab] = parse(from);
  const [br, bg, bb] = parse(to);
  const channel = (a: number, b: number) =>
    Math.round(a + (b - a) * t)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(ar ?? 0, br ?? 0)}${channel(ag ?? 0, bg ?? 0)}${channel(ab ?? 0, bb ?? 0)}`;
}

function interpolateColor(colors: readonly string[], ratio: number) {
  const t = Number.isFinite(ratio) ? clamp(ratio, 0, 1) : 0;
  const position = t * (colors.length - 1);
  const index = Math.min(colors.length - 2, Math.floor(position));
  const from = colors[index] ?? colors[0] ?? "#000000";
  const to = colors[index + 1] ?? from;
  return mixHex(from, to, position - index);
}

function metricNumber(row: AlgeriaWilayaMapRow, metric: WilayaMapMetric) {
  return Number(row[metric]) || 0;
}

function localeFor(lang: Lang) {
  return lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-US";
}

function formatInteger(value: number, lang: Lang) {
  return Math.round(value).toLocaleString(localeFor(lang));
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function formatMetricValue(row: AlgeriaWilayaMapRow, metric: WilayaMapMetric, lang: Lang) {
  if (metric === "orders") return formatInteger(row.orders, lang);
  if (metric === "revenue") return formatDA(Math.round(row.revenue), lang);
  return formatPercent(metricNumber(row, metric));
}

function compactAmount(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  return String(Math.round(value));
}

function compactLabel(row: AlgeriaWilayaMapRow, metric: WilayaMapMetric) {
  if (metric === "orders") return `${row.code} · ${row.orders}`;
  if (metric === "revenue") return `${row.code} · ${compactAmount(row.revenue)}`;
  return `${row.code} · ${Math.round(metricNumber(row, metric))}%`;
}

interface LabelLayout {
  code: string;
  text: string;
  leftPct: number;
  topPct: number;
}

export function AlgeriaWilayaMap({
  rows,
  metric,
  lang,
  labels,
  className,
}: {
  rows: AlgeriaWilayaMapRow[];
  metric: WilayaMapMetric;
  lang: Lang;
  labels: AlgeriaWilayaMapLabels;
  className?: string;
}) {
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const rowByCode = useMemo(() => new Map(rows.map((row) => [row.code, row])), [rows]);
  const returnMetric = metric === "returnRate";
  const scale = returnMetric ? RETURN_COLORS : GREEN_COLORS;
  const rateMetric = metric === "deliveryRate" || returnMetric;

  const maxValue = useMemo(() => {
    if (rateMetric) return 100;
    const values = rows.filter((row) => row.orders > 0).map((row) => metricNumber(row, metric));
    return Math.max(1, ...values);
  }, [rows, metric, rateMetric]);

  const topRow = useMemo(
    () =>
      [...rows]
        .filter((row) => row.orders > 0)
        .sort(
          (a, b) => metricNumber(b, metric) - metricNumber(a, metric) || b.orders - a.orders,
        )[0],
    [rows, metric],
  );

  const displayCode = hoveredCode ?? selectedCode ?? topRow?.code ?? null;
  const displayRow = displayCode ? rowByCode.get(displayCode) : undefined;
  const displayShape = displayCode ? SHAPE_BY_CODE.get(displayCode) : undefined;

  const fillFor = (row: AlgeriaWilayaMapRow | undefined) => {
    if (!row || row.orders <= 0) return EMPTY_FILL;
    return interpolateColor(scale, metricNumber(row, metric) / maxValue);
  };

  const metricLabel = {
    orders: labels.orders,
    revenue: labels.revenue,
    deliveryRate: labels.deliveryRate,
    returnRate: labels.returnRate,
  }[metric];

  const labelLayouts = useMemo<LabelLayout[]>(() => {
    const priority = displayCode;
    const active = rows.filter((row) => row.orders > 0 || row.code === priority);
    active.sort((a, b) => {
      if (a.code === priority) return -1;
      if (b.code === priority) return 1;
      return metricNumber(b, metric) - metricNumber(a, metric) || b.orders - a.orders;
    });

    const placed: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    const layouts: LabelLayout[] = [];
    for (const row of active) {
      const shape = SHAPE_BY_CODE.get(row.code);
      if (!shape) continue;
      const text = compactLabel(row, metric);
      const width = Math.max(56, text.length * 8.4 + 18);
      const [anchorX, anchorY] = shape.label;
      const isPriority = row.code === priority;
      let point: { x: number; y: number } | null = null;

      for (const [dx, dy] of LABEL_OFFSETS) {
        const x = anchorX + dx;
        const y = anchorY + dy;
        const box = {
          left: x - width / 2,
          right: x + width / 2,
          top: y - LABEL_HEIGHT / 2,
          bottom: y + LABEL_HEIGHT / 2,
        };
        const inside =
          box.left >= ALGERIA_MAP_MIN_X + 6 &&
          box.right <= ALGERIA_MAP_MIN_X + ALGERIA_MAP_WIDTH - 6 &&
          box.top >= ALGERIA_MAP_MIN_Y + 6 &&
          box.bottom <= ALGERIA_MAP_MIN_Y + ALGERIA_MAP_HEIGHT - 6;
        const collides = placed.some(
          (other) =>
            !(
              box.right + 4 < other.left ||
              box.left - 4 > other.right ||
              box.bottom + 4 < other.top ||
              box.top - 4 > other.bottom
            ),
        );
        if (!collides && (inside || isPriority)) {
          point = { x, y };
          break;
        }
      }

      if (!point) {
        if (!isPriority) continue;
        point = {
          x: clamp(
            anchorX,
            ALGERIA_MAP_MIN_X + width / 2 + 4,
            ALGERIA_MAP_MIN_X + ALGERIA_MAP_WIDTH - width / 2 - 4,
          ),
          y: clamp(
            anchorY,
            ALGERIA_MAP_MIN_Y + LABEL_HEIGHT / 2 + 4,
            ALGERIA_MAP_MIN_Y + ALGERIA_MAP_HEIGHT - LABEL_HEIGHT / 2 - 4,
          ),
        };
      }

      placed.push({
        left: point.x - width / 2,
        right: point.x + width / 2,
        top: point.y - LABEL_HEIGHT / 2,
        bottom: point.y + LABEL_HEIGHT / 2,
      });
      layouts.push({
        code: row.code,
        text,
        leftPct: ((point.x - ALGERIA_MAP_MIN_X) / ALGERIA_MAP_WIDTH) * 100,
        topPct: ((point.y - ALGERIA_MAP_MIN_Y) / ALGERIA_MAP_HEIGHT) * 100,
      });
    }
    return layouts;
  }, [rows, metric, displayCode]);

  const handleSelect = (code: string) => {
    setSelectedCode(code);
  };

  const handleKeyDown = (event: KeyboardEvent<SVGPathElement>, code: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelectedCode(code);
    }
  };

  const handleClick = (event: MouseEvent<SVGPathElement>, code: string) => {
    event.stopPropagation();
    setSelectedCode(code);
  };

  const legendMax =
    metric === "orders"
      ? formatInteger(maxValue, lang)
      : metric === "revenue"
        ? formatDA(Math.round(maxValue), lang)
        : "100%";
  const legendRange = rateMetric ? `0% – ${legendMax}` : `0 – ${legendMax}`;

  const dir = lang === "ar" ? "rtl" : "ltr";

  return (
    <div
      dir={dir}
      className={`flex flex-col gap-gutter-md lg:flex-row lg:items-start ${className ?? ""}`}
    >
      <div className="min-w-0 flex-1">
        <div className="relative overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low p-2 sm:p-4">
          <div className="relative w-full">
            <svg
              viewBox={ALGERIA_MAP_VIEWBOX}
              className="block h-auto w-full select-none drop-shadow-[0_10px_18px_rgba(20,48,28,0.10)]"
              role="img"
              aria-label={labels.mapLabels.ariaLabel}
              onClick={() => setSelectedCode(null)}
            >
              {ALGERIA_WILAYA_SHAPES.map((shape) => {
                const row = rowByCode.get(shape.code);
                const isActive = (row?.orders ?? 0) > 0;
                const selected = selectedCode === shape.code;
                const isDisplay = displayCode === shape.code;
                const label = row
                  ? `${shape.code} ${row.name}: ${formatMetricValue(row, metric, lang)} ${metricLabel}`
                  : shape.code;
                return (
                  <path
                    key={shape.code}
                    d={shape.d}
                    data-wilaya={shape.code}
                    fill={fillFor(row)}
                    stroke={isDisplay ? "#0b3b24" : "#ffffff"}
                    strokeWidth={isDisplay ? 1.8 : 0.9}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    role="button"
                    tabIndex={isActive ? 0 : -1}
                    aria-label={label}
                    aria-pressed={selected}
                    onClick={(event) => handleClick(event, shape.code)}
                    onKeyDown={(event) => handleKeyDown(event, shape.code)}
                    onMouseEnter={() => setHoveredCode(shape.code)}
                    onMouseLeave={() => setHoveredCode(null)}
                    onFocus={() => setHoveredCode(shape.code)}
                    onBlur={() => setHoveredCode(null)}
                    className="cursor-pointer outline-none transition-[fill] duration-200 focus-visible:stroke-primary focus-visible:[stroke-width:2.5]"
                  />
                );
              })}
              {displayShape && (
                <path
                  d={displayShape.d}
                  fill="rgba(11, 59, 36, 0.08)"
                  stroke="#0b3b24"
                  strokeWidth={2.4}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              )}
            </svg>

            <div className="pointer-events-none absolute inset-0 z-10 hidden md:block">
              {labelLayouts.map((item) => {
                const isDisplay = item.code === displayCode;
                return (
                  <button
                    key={item.code}
                    type="button"
                    dir="ltr"
                    tabIndex={-1}
                    aria-hidden="true"
                    style={{ left: `${item.leftPct}%`, top: `${item.topPct}%` }}
                    onClick={() => handleSelect(item.code)}
                    onMouseEnter={() => setHoveredCode(item.code)}
                    onMouseLeave={() => setHoveredCode(null)}
                    onFocus={() => setHoveredCode(item.code)}
                    onBlur={() => setHoveredCode(null)}
                    className={
                      isDisplay
                        ? "pointer-events-auto absolute z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-primary bg-primary px-2 py-0.5 font-headline text-[10px] font-semibold leading-none text-on-primary shadow-sm tabular-nums"
                        : "pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-outline-variant bg-surface-container-lowest/95 px-2 py-0.5 font-headline text-[10px] font-semibold leading-none text-on-surface shadow-sm tabular-nums transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
                    }
                  >
                    {item.text}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 flex items-center gap-3 px-1" dir="ltr">
            <div
              className="h-2 w-28 shrink-0 rounded-full sm:w-36"
              style={{ background: `linear-gradient(90deg, ${scale.join(", ")})` }}
            />
            <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
              {legendRange}
            </span>
            <span className="ms-auto hidden font-body text-label-sm text-on-surface-variant sm:inline">
              {metricLabel}
            </span>
          </div>
        </div>
      </div>

      <aside className="flex w-full shrink-0 flex-col rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm lg:w-80 lg:p-5">
        {displayRow ? (
          <>
            <div className="flex items-center gap-2">
              <span
                dir="ltr"
                className="rounded-md bg-primary px-2 py-0.5 font-mono text-label-sm text-on-primary"
              >
                {displayRow.code}
              </span>
              <h3 className="truncate font-headline text-title-md text-on-surface">
                {displayRow.name}
              </h3>
            </div>

            <div className="mt-4 rounded-xl bg-surface-container-low p-3">
              <p className="font-body text-label-sm text-on-surface-variant">{metricLabel}</p>
              <p className="mt-1 font-headline text-headline-md text-on-surface tabular-nums">
                <span dir="ltr">{formatMetricValue(displayRow, metric, lang)}</span>
              </p>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
              <div>
                <dt className="font-body text-label-sm text-on-surface-variant">{labels.orders}</dt>
                <dd className="font-headline text-label-md text-on-surface tabular-nums" dir="ltr">
                  {formatInteger(displayRow.orders, lang)}
                </dd>
              </div>
              <div>
                <dt className="font-body text-label-sm text-on-surface-variant">
                  {labels.clients}
                </dt>
                <dd className="font-headline text-label-md text-on-surface tabular-nums" dir="ltr">
                  {formatInteger(displayRow.clients, lang)}
                </dd>
              </div>
              <div>
                <dt className="font-body text-label-sm text-on-surface-variant">
                  {labels.delivered}
                </dt>
                <dd className="font-headline text-label-md text-on-surface tabular-nums" dir="ltr">
                  {formatInteger(displayRow.delivered, lang)}
                </dd>
              </div>
              <div>
                <dt className="font-body text-label-sm text-on-surface-variant">
                  {labels.returned}
                </dt>
                <dd className="font-headline text-label-md text-on-surface tabular-nums" dir="ltr">
                  {formatInteger(displayRow.returned, lang)}
                </dd>
              </div>
              <div>
                <dt className="font-body text-label-sm text-on-surface-variant">
                  {labels.deliveryRate}
                </dt>
                <dd className="font-headline text-label-md text-on-surface tabular-nums" dir="ltr">
                  {formatPercent(displayRow.deliveryRate)}
                </dd>
              </div>
              <div>
                <dt className="font-body text-label-sm text-on-surface-variant">
                  {labels.returnRate}
                </dt>
                <dd className="font-headline text-label-md text-error tabular-nums" dir="ltr">
                  {formatPercent(displayRow.returnRate)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-outline-variant px-3 py-2">
              <span className="font-body text-label-sm text-on-surface-variant">
                {labels.revenue}
              </span>
              <span className="font-headline text-label-md text-on-surface tabular-nums" dir="ltr">
                {formatDA(Math.round(displayRow.revenue), lang)}
              </span>
            </div>

            {displayRow.orders === 0 && (
              <p className="mt-4 font-body text-label-sm text-on-surface-variant">
                {labels.noOrders}
              </p>
            )}
          </>
        ) : null}

        <p className="mt-4 border-t border-outline-variant/60 pt-3 font-body text-label-sm text-on-surface-variant">
          {labels.hint}
        </p>
      </aside>
    </div>
  );
}
