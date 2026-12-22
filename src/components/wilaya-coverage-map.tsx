import { useId } from "react";

export interface WilayaCoverageMapLabels {
  ariaLabel: string;
  algiers: string;
  oran: string;
  constantine: string;
  bechar: string;
  ouargla: string;
  tindouf: string;
  tamanrasset: string;
}

const ALGERIA_PATH =
  "M 349 110 L 391 95 L 440 75 L 485 69 L 539 68 L 625 65 L 620 102 L 601 152 L 651 232 L 662 285 L 670 362 L 714 400 L 651 458 L 555 502 L 490 488 L 428 455 L 280 362 L 180 305 L 180 295 L 262 250 L 314 225 L 371 185 L 361 125 Z";

export function WilayaCoverageMap({
  labels,
  className,
  valuesByCode,
}: {
  labels: WilayaCoverageMapLabels;
  className?: string;
  /** Live values keyed by wilaya code (e.g. "16"). When provided, shown on pins. */
  valuesByCode?: Record<string, number | string>;
}) {
  const valueFor = (code: string) => {
    const v = valuesByCode?.[code];
    return v === undefined || v === null || v === "" ? null : String(v);
  };
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const topGradient = `dzTopGrad-${uid}`;
  const sideGradient = `dzSideGrad-${uid}`;
  const routeGradient = `dzRouteGrad-${uid}`;
  const shadow = `dzShadow-${uid}`;
  const pinGlow = `pinGlow-${uid}`;
  const grid = `dzGrid-${uid}`;
  const clip = `dzClip-${uid}`;

  return (
    <svg
      viewBox="0 0 900 560"
      className={className ?? "h-auto w-full overflow-visible"}
      role="img"
      aria-label={labels.ariaLabel}
      data-testid="wilaya-coverage-map"
    >
      <defs>
        <linearGradient id={topGradient} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--color-accent-container)" />
          <stop offset="48%" stopColor="var(--color-accent-container)" />
          <stop offset="100%" stopColor="var(--color-accent-container)" />
        </linearGradient>
        <linearGradient id={sideGradient} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0B4F35" />
          <stop offset="50%" stopColor="#14734C" />
          <stop offset="100%" stopColor="#0A3F2B" />
        </linearGradient>
        <linearGradient id={routeGradient} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--color-accent)" />
          <stop offset="50%" stopColor="var(--color-success)" />
          <stop offset="100%" stopColor="var(--color-warning)" />
        </linearGradient>
        <filter id={shadow} x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow
            dx="0"
            dy="22"
            stdDeviation="18"
            floodColor="var(--color-primary)"
            floodOpacity="0.18"
          />
        </filter>
        <filter id={pinGlow} x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow
            dx="0"
            dy="4"
            stdDeviation="4"
            floodColor="var(--color-primary)"
            floodOpacity="0.28"
          />
        </filter>
        <pattern id={grid} width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="0.6"
            strokeOpacity="0.14"
          />
        </pattern>
        <clipPath id={clip}>
          <path d={ALGERIA_PATH} />
        </clipPath>
      </defs>

      <ellipse cx="465" cy="485" rx="250" ry="42" fill="var(--color-primary)" opacity="0.09" />

      <g transform="translate(0, 18)" filter={`url(#${shadow})`}>
        <path
          d={ALGERIA_PATH}
          fill={`url(#${sideGradient})`}
          stroke="var(--color-primary)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>

      <path
        d={ALGERIA_PATH}
        fill={`url(#${topGradient})`}
        stroke="var(--color-primary)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      <g clipPath={`url(#${clip})`}>
        <rect x="160" y="50" width="580" height="470" fill={`url(#${grid})`} />
        <path
          d="M 330 120 Q 480 85 640 95 L 640 50 L 330 50 Z"
          fill="var(--color-primary)"
          opacity="0.14"
        />
        <ellipse cx="565" cy="415" rx="95" ry="52" fill="var(--color-primary)" opacity="0.12" />
        <ellipse cx="565" cy="415" rx="52" ry="26" fill="var(--color-primary)" opacity="0.10" />
        <g stroke="var(--color-primary)" strokeWidth="1" strokeDasharray="4 4" opacity="0.28">
          <line x1="485" y1="78" x2="391" y2="102" />
          <line x1="485" y1="78" x2="572" y2="85" />
          <line x1="485" y1="78" x2="555" y2="195" />
          <line x1="391" y1="102" x2="360" y2="192" />
          <line x1="572" y1="85" x2="555" y2="195" />
          <line x1="360" y1="192" x2="555" y2="195" />
          <line x1="555" y1="195" x2="550" y2="420" />
          <line x1="360" y1="192" x2="550" y2="420" />
          <line x1="360" y1="192" x2="230" y2="288" />
        </g>
      </g>

      <g fill="none" strokeLinecap="round">
        <path
          d="M 485 78 Q 438 45 391 102"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <path
          d="M 485 78 Q 530 42 572 85"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <path d="M 485 78 Q 545 128 555 195" stroke="var(--color-success)" strokeWidth="2.8" />
        <path d="M 485 78 Q 405 115 360 192" stroke="var(--color-success)" strokeWidth="2.5" />
        <path d="M 555 195 Q 585 308 550 420" stroke={`url(#${routeGradient})`} strokeWidth="3" />
        <path
          d="M 360 192 Q 290 220 230 288"
          stroke="var(--color-accent)"
          strokeWidth="2.2"
          strokeDasharray="5 4"
        />
      </g>

      <g filter={`url(#${pinGlow})`}>
        <rect
          x="430"
          y="61"
          width="16"
          height="16"
          rx="4"
          fill="#FFFFFF"
          stroke="var(--color-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="524"
          y="132"
          width="16"
          height="16"
          rx="4"
          fill="#FFFFFF"
          stroke="var(--color-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="562"
          y="300"
          width="16"
          height="16"
          rx="4"
          fill="#FFFFFF"
          stroke="var(--color-warning)"
          strokeWidth="1.5"
        />
      </g>

      {/* 16 Algiers (primary hub) */}
      <g transform="translate(485, 78)">
        <circle r="18" fill="var(--color-accent)" opacity="0.22" />
        <circle
          r="10"
          fill="var(--color-primary)"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          filter={`url(#${pinGlow})`}
        />
        <circle r="3.5" fill="var(--color-accent-container)" />
        <g transform="translate(0, -24)">
          <rect
            x="-42"
            y="-13"
            width="84"
            height="24"
            rx="12"
            fill="var(--color-primary)"
            filter={`url(#${pinGlow})`}
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, Noto Sans Arabic, sans-serif"
            fontSize="11"
            fontWeight="700"
          >
            {valueFor("16") ? `16 ${labels.algiers} · ${valueFor("16")}` : `16 · ${labels.algiers}`}
          </text>
        </g>
      </g>

      {/* 31 Oran */}
      <g transform="translate(391, 102)">
        <circle r="13" fill="var(--color-accent)" opacity="0.2" />
        <circle
          r="7"
          fill="var(--color-primary)"
          stroke="#FFFFFF"
          strokeWidth="2"
          filter={`url(#${pinGlow})`}
        />
        <g transform="translate(-44, -22)">
          <rect
            x="-36"
            y="-12"
            width="72"
            height="22"
            rx="11"
            fill="#FFFFFF"
            stroke="var(--color-outline-variant)"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontFamily="Inter, Noto Sans Arabic, sans-serif"
            fontSize="10.5"
            fontWeight="600"
          >
            {valueFor("31") ? `31 ${labels.oran} · ${valueFor("31")}` : `31 · ${labels.oran}`}
          </text>
        </g>
      </g>

      {/* 25 Constantine */}
      <g transform="translate(572, 85)">
        <circle r="13" fill="var(--color-accent)" opacity="0.2" />
        <circle
          r="7"
          fill="var(--color-primary)"
          stroke="#FFFFFF"
          strokeWidth="2"
          filter={`url(#${pinGlow})`}
        />
        <g transform="translate(52, -22)">
          <rect
            x="-44"
            y="-12"
            width="88"
            height="22"
            rx="11"
            fill="#FFFFFF"
            stroke="var(--color-outline-variant)"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontFamily="Inter, Noto Sans Arabic, sans-serif"
            fontSize="10.5"
            fontWeight="600"
          >
            {valueFor("25")
              ? `25 ${labels.constantine} · ${valueFor("25")}`
              : `25 · ${labels.constantine}`}
          </text>
        </g>
      </g>

      {/* 08 Bechar */}
      <g transform="translate(360, 192)">
        <circle r="12" fill="var(--color-accent)" opacity="0.18" />
        <circle
          r="6.5"
          fill="var(--color-primary)"
          stroke="#FFFFFF"
          strokeWidth="2"
          filter={`url(#${pinGlow})`}
        />
        <g transform="translate(-48, 0)">
          <rect
            x="-34"
            y="-11"
            width="68"
            height="22"
            rx="11"
            fill="#FFFFFF"
            stroke="var(--color-outline-variant)"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontFamily="Inter, Noto Sans Arabic, sans-serif"
            fontSize="10.5"
            fontWeight="600"
          >
            {valueFor("08") ? `08 ${labels.bechar} · ${valueFor("08")}` : `08 · ${labels.bechar}`}
          </text>
        </g>
      </g>

      {/* 30 Ouargla */}
      <g transform="translate(555, 195)">
        <circle r="12" fill="var(--color-accent)" opacity="0.18" />
        <circle
          r="6.5"
          fill="var(--color-primary)"
          stroke="#FFFFFF"
          strokeWidth="2"
          filter={`url(#${pinGlow})`}
        />
        <g transform="translate(50, 0)">
          <rect
            x="-36"
            y="-11"
            width="72"
            height="22"
            rx="11"
            fill="#FFFFFF"
            stroke="var(--color-outline-variant)"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontFamily="Inter, Noto Sans Arabic, sans-serif"
            fontSize="10.5"
            fontWeight="600"
          >
            {valueFor("30") ? `30 ${labels.ouargla} · ${valueFor("30")}` : `30 · ${labels.ouargla}`}
          </text>
        </g>
      </g>

      {/* 37 Tindouf */}
      <g transform="translate(230, 288)">
        <circle r="10" fill="var(--color-accent)" opacity="0.18" />
        <circle
          r="6"
          fill="var(--color-primary)"
          stroke="#FFFFFF"
          strokeWidth="2"
          filter={`url(#${pinGlow})`}
        />
        <g transform="translate(-42, 22)">
          <rect
            x="-38"
            y="-11"
            width="76"
            height="22"
            rx="11"
            fill="#FFFFFF"
            stroke="var(--color-outline-variant)"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontFamily="Inter, Noto Sans Arabic, sans-serif"
            fontSize="10.5"
            fontWeight="600"
          >
            {valueFor("37") ? `37 ${labels.tindouf} · ${valueFor("37")}` : `37 · ${labels.tindouf}`}
          </text>
        </g>
      </g>

      {/* 11 Tamanrasset */}
      <g transform="translate(550, 420)">
        <circle r="14" fill="var(--color-warning)" opacity="0.22" />
        <circle
          r="7.5"
          fill="var(--color-primary)"
          stroke="#FFFFFF"
          strokeWidth="2"
          filter={`url(#${pinGlow})`}
        />
        <g transform="translate(56, 4)">
          <rect
            x="-44"
            y="-11"
            width="88"
            height="22"
            rx="11"
            fill="#FFFFFF"
            stroke="var(--color-outline-variant)"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontFamily="Inter, Noto Sans Arabic, sans-serif"
            fontSize="10.5"
            fontWeight="600"
          >
            {valueFor("11")
              ? `11 ${labels.tamanrasset} · ${valueFor("11")}`
              : `11 · ${labels.tamanrasset}`}
          </text>
        </g>
      </g>
    </svg>
  );
}
