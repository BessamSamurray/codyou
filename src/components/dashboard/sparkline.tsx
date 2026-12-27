export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const safe = values.length ? values : [0];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const points = safe
    .map((value, index) => {
      const x = safe.length === 1 ? 40 : (index / (safe.length - 1)) * 80;
      const y = 21 - ((value - min) / span) * 17;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 80 24" className="h-6 w-12 shrink-0 sm:w-20" aria-hidden="true">
      <polygon points={`0,24 ${points} 80,24`} fill={color} opacity="0.12" />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
