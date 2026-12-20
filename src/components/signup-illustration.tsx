export function SignupAsideBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg
        viewBox="0 0 540 1024"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="builderGrid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke="#0F5132"
              strokeWidth="0.7"
              strokeOpacity="0.06"
            />
            <circle cx="0" cy="0" r="1.2" fill="#10B981" fillOpacity="0.18" />
          </pattern>
          <radialGradient id="builderGlow" cx="50%" cy="50%" r="48%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="70%" stopColor="#D1FAE5" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#builderGrid)" />
        <rect width="100%" height="100%" fill="url(#builderGlow)" />
        <circle
          cx="50%"
          cy="52%"
          r="200"
          fill="none"
          stroke="#10B981"
          strokeWidth="1"
          strokeOpacity="0.14"
          strokeDasharray="6 6"
        />
      </svg>
    </div>
  );
}

interface SignupIllustrationProps {
  step: number;
  ariaLabel: string;
  currency: string;
}

export function SignupIllustration({ step, ariaLabel, currency }: SignupIllustrationProps) {
  if (step === 2) {
    return (
      <svg
        viewBox="0 0 440 340"
        className="h-auto w-full max-w-md"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id="s2Green" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#0F5132" />
          </linearGradient>
          <linearGradient id="s2Gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <filter id="s2Drop" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="14"
              stdDeviation="12"
              floodColor="#0F5132"
              floodOpacity="0.16"
            />
          </filter>
        </defs>
        <ellipse cx="220" cy="306" rx="155" ry="18" fill="#0F5132" opacity="0.1" />
        <g transform="translate(80, 56)" filter="url(#s2Drop)">
          <rect
            x="18"
            y="64"
            width="244"
            height="168"
            rx="16"
            fill="#FFFFFF"
            stroke="#D1E4D8"
            strokeWidth="2"
          />
          <path d="M 8 64 L 272 64 L 256 22 L 24 22 Z" fill="url(#s2Green)" />
          <rect x="38" y="64" width="36" height="18" rx="6" fill="#10B981" />
          <rect x="122" y="64" width="36" height="18" rx="6" fill="#10B981" />
          <rect x="206" y="64" width="36" height="18" rx="6" fill="#10B981" />
          <rect
            x="44"
            y="106"
            width="108"
            height="92"
            rx="12"
            fill="#ECFDF5"
            stroke="#A7F3D0"
            strokeWidth="1.5"
          />
          <circle cx="98" cy="142" r="18" fill="url(#s2Green)" />
          <rect x="64" y="170" width="68" height="8" rx="4" fill="#0F5132" opacity="0.7" />
          <rect x="170" y="106" width="66" height="126" rx="10" fill="#0F5132" />
          <circle cx="184" cy="172" r="4" fill="#FDE68A" />
        </g>
        <g transform="translate(316, 36)" filter="url(#s2Drop)">
          <circle cx="28" cy="28" r="24" fill="url(#s2Gold)" stroke="#FFFFFF" strokeWidth="3" />
          <path
            d="M 19 28 L 25 34 L 37 22"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    );
  }

  if (step === 3) {
    return (
      <svg
        viewBox="0 0 440 340"
        className="h-auto w-full max-w-md"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id="s3Green" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#0F5132" />
          </linearGradient>
          <filter id="s3Drop" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="14"
              stdDeviation="12"
              floodColor="#0F5132"
              floodOpacity="0.16"
            />
          </filter>
        </defs>
        <ellipse cx="220" cy="306" rx="155" ry="18" fill="#0F5132" opacity="0.1" />
        <g transform="translate(80, 50)" filter="url(#s3Drop)">
          <rect
            x="0"
            y="34"
            width="280"
            height="200"
            rx="22"
            fill="#FFFFFF"
            stroke="#D1E4D8"
            strokeWidth="2"
          />
          <path
            d="M 30 90 H 250 M 30 140 H 250 M 90 50 V 210 M 190 50 V 210"
            stroke="#E5F2EA"
            strokeWidth="2"
          />
          <path
            d="M 40 180 Q 140 80 240 160"
            fill="none"
            stroke="#10B981"
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <circle cx="46" cy="176" r="10" fill="#0F5132" />
          <circle cx="236" cy="158" r="10" fill="#F59E0B" />
          <g transform="translate(108, 42)">
            <path
              d="M 32 0 C 14 0 0 14 0 32 C 0 54 32 82 32 82 C 32 82 64 54 64 32 C 64 14 50 0 32 0 Z"
              fill="url(#s3Green)"
              stroke="#FFFFFF"
              strokeWidth="3"
            />
            <circle cx="32" cy="30" r="11" fill="#FFFFFF" />
            <circle cx="32" cy="30" r="5" fill="#10B981" />
          </g>
        </g>
      </svg>
    );
  }

  if (step === 4) {
    return (
      <svg
        viewBox="0 0 440 340"
        className="h-auto w-full max-w-md"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id="s4Green" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#0F5132" />
          </linearGradient>
          <filter id="s4Drop" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="14"
              stdDeviation="12"
              floodColor="#0F5132"
              floodOpacity="0.16"
            />
          </filter>
        </defs>
        <ellipse cx="220" cy="306" rx="165" ry="18" fill="#0F5132" opacity="0.1" />
        <g transform="translate(56, 78)" filter="url(#s4Drop)">
          <rect x="18" y="36" width="196" height="128" rx="16" fill="url(#s4Green)" />
          <rect x="34" y="54" width="108" height="14" rx="5" fill="#FFFFFF" opacity="0.9" />
          <rect x="34" y="78" width="76" height="10" rx="5" fill="#A7F3D0" opacity="0.8" />
          <path
            d="M 218 68 L 284 68 L 312 108 L 312 164 L 218 164 Z"
            fill="#0F261D"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <polygon points="232,80 276,80 296,108 232,108" fill="#D1FAE5" />
          <circle cx="78" cy="170" r="24" fill="#1E3A2F" stroke="#FFFFFF" strokeWidth="4" />
          <circle cx="78" cy="170" r="9" fill="#10B981" />
          <circle cx="264" cy="170" r="24" fill="#1E3A2F" stroke="#FFFFFF" strokeWidth="4" />
          <circle cx="264" cy="170" r="9" fill="#10B981" />
        </g>
        <g transform="translate(310, 32)" filter="url(#s4Drop)">
          <polygon
            points="40,8 76,24 40,40 4,24"
            fill="#F3D5B5"
            stroke="#A47148"
            strokeWidth="1.2"
          />
          <polygon
            points="4,24 40,40 40,78 4,62"
            fill="#D4A373"
            stroke="#A47148"
            strokeWidth="1.2"
          />
          <polygon
            points="40,40 76,24 76,62 40,78"
            fill="#C39162"
            stroke="#A47148"
            strokeWidth="1.2"
          />
          <polygon points="22,16 58,32 50,36 14,20" fill="#10B981" opacity="0.9" />
        </g>
      </svg>
    );
  }

  if (step === 5) {
    return (
      <svg
        viewBox="0 0 440 340"
        className="h-auto w-full max-w-md"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id="s5Green" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#0F5132" />
          </linearGradient>
          <linearGradient id="s5Gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <filter id="s5Drop" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="14"
              stdDeviation="12"
              floodColor="#0F5132"
              floodOpacity="0.16"
            />
          </filter>
        </defs>
        <ellipse cx="220" cy="306" rx="150" ry="18" fill="#0F5132" opacity="0.1" />
        <g transform="translate(150, 42)" filter="url(#s5Drop)">
          <path
            d="M 70 10 C 102 44 114 96 106 156 L 34 156 C 26 96 38 44 70 10 Z"
            fill="url(#s5Green)"
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          <circle cx="70" cy="84" r="20" fill="#FFFFFF" />
          <circle cx="70" cy="84" r="11" fill="#10B981" />
          <path d="M 34 128 L 8 164 L 38 156 Z" fill="#0A3622" />
          <path d="M 106 128 L 132 164 L 102 156 Z" fill="#0A3622" />
          <path d="M 52 162 L 70 210 L 88 162 Z" fill="url(#s5Gold)" />
        </g>
        <circle cx="104" cy="94" r="10" fill="url(#s5Gold)" opacity="0.9" />
        <circle cx="336" cy="116" r="8" fill="#10B981" opacity="0.7" />
        <circle cx="320" cy="224" r="12" fill="url(#s5Gold)" opacity="0.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 440 340" className="h-auto w-full max-w-md" role="img" aria-label={ariaLabel}>
      <defs>
        <linearGradient id="s1Card" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#ECFDF5" />
        </linearGradient>
        <linearGradient id="s1Green" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#0F5132" />
        </linearGradient>
        <linearGradient id="s1Gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <filter id="s1Drop" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#0F5132" floodOpacity="0.16" />
        </filter>
      </defs>
      <ellipse cx="220" cy="306" rx="150" ry="18" fill="#0F5132" opacity="0.1" />
      <g transform="translate(70, 52)" filter="url(#s1Drop)">
        <rect x="0" y="8" width="300" height="210" rx="22" fill="#0A3622" />
        <rect
          x="0"
          y="0"
          width="300"
          height="210"
          rx="22"
          fill="url(#s1Card)"
          stroke="#D1E4D8"
          strokeWidth="2"
        />
        <circle cx="150" cy="70" r="34" fill="url(#s1Green)" />
        <circle cx="150" cy="60" r="12" fill="#FFFFFF" />
        <path d="M 126 90 C 126 76 174 76 174 90" fill="#FFFFFF" />
        <rect x="75" y="122" width="150" height="12" rx="6" fill="#0F5132" opacity="0.85" />
        <rect x="98" y="144" width="104" height="8" rx="4" fill="#10B981" opacity="0.45" />
        <rect x="52" y="168" width="196" height="22" rx="11" fill="#D1FAE5" />
        <circle cx="72" cy="179" r="6" fill="#0F5132" />
        <rect x="86" y="175" width="120" height="8" rx="4" fill="#0F5132" opacity="0.65" />
      </g>
      <g transform="translate(328, 34)" filter="url(#s1Drop)">
        <path
          d="M 38 4 L 72 16 L 72 42 C 72 64 56 80 38 88 C 20 80 4 64 4 42 L 4 16 Z"
          fill="url(#s1Green)"
          stroke="#FFFFFF"
          strokeWidth="3"
        />
        <path
          d="M 25 44 L 34 53 L 52 34"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g transform="translate(38, 198)" filter="url(#s1Drop)">
        <circle cx="28" cy="28" r="26" fill="url(#s1Gold)" stroke="#FFFFFF" strokeWidth="3" />
        <text
          x="28"
          y="34"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Inter, Noto Sans Arabic, sans-serif"
          fontSize="14"
          fontWeight="800"
        >
          {currency}
        </text>
      </g>
    </svg>
  );
}
