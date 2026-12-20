export function AuthAsideBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg
        viewBox="0 0 640 1024"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="asideGrid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke="#0F5132"
              strokeWidth="0.7"
              strokeOpacity="0.06"
            />
            <circle cx="0" cy="0" r="1.2" fill="#10B981" fillOpacity="0.18" />
          </pattern>
          <radialGradient id="asideGlowTop" cx="20%" cy="15%" r="55%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="asideGlowCenter" cx="50%" cy="54%" r="42%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="65%" stopColor="#D1FAE5" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#asideGrid)" />
        <rect width="100%" height="100%" fill="url(#asideGlowTop)" />
        <rect width="100%" height="100%" fill="url(#asideGlowCenter)" />
        <circle
          cx="50%"
          cy="54%"
          r="230"
          fill="none"
          stroke="#10B981"
          strokeWidth="1"
          strokeOpacity="0.14"
          strokeDasharray="6 6"
        />
        <circle
          cx="50%"
          cy="54%"
          r="290"
          fill="none"
          stroke="#0F5132"
          strokeWidth="0.8"
          strokeOpacity="0.08"
        />
      </svg>
    </div>
  );
}

export function AuthAsideIllustration({
  ariaLabel,
  currency,
}: {
  ariaLabel: string;
  currency: string;
}) {
  return (
    <svg viewBox="0 0 560 380" className="h-auto w-full max-w-lg" role="img" aria-label={ariaLabel}>
      <defs>
        <linearGradient id="tabletBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E3A2F" />
          <stop offset="100%" stopColor="#0F261D" />
        </linearGradient>
        <linearGradient id="screenBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F2FBF6" />
        </linearGradient>
        <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#0F5132" />
        </linearGradient>
        <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="boxTop" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F3D5B5" />
          <stop offset="100%" stopColor="#E6BA8E" />
        </linearGradient>
        <linearGradient id="boxLeft" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D4A373" />
          <stop offset="100%" stopColor="#BC8A5F" />
        </linearGradient>
        <linearGradient id="boxRight" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#C39162" />
          <stop offset="100%" stopColor="#A47148" />
        </linearGradient>
        <filter id="softDrop" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#0F5132" floodOpacity="0.16" />
        </filter>
        <filter id="cardFloat" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#0F5132" floodOpacity="0.14" />
        </filter>
      </defs>

      {/* Ambient Decorative Circles */}
      <circle cx="280" cy="195" r="158" fill="#10B981" opacity="0.08" />
      <circle cx="280" cy="195" r="118" fill="#FFFFFF" opacity="0.55" />
      <ellipse cx="280" cy="342" rx="195" ry="22" fill="#0F5132" opacity="0.10" />

      {/* Dashed Delivery Arc Connecting Pin to Parcel */}
      <path
        d="M 105 268 Q 220 355 435 280"
        fill="none"
        stroke="#10B981"
        strokeWidth="2.5"
        strokeDasharray="6 5"
        opacity="0.7"
      />

      {/* Main Floating Dashboard Frame */}
      <g transform="translate(105, 62)" filter="url(#softDrop)">
        <rect x="0" y="8" width="350" height="236" rx="22" fill="#0A3622" />
        <rect x="0" y="0" width="350" height="236" rx="22" fill="url(#tabletBody)" />
        <rect x="12" y="12" width="326" height="212" rx="14" fill="url(#screenBg)" />

        <circle cx="30" cy="28" r="4" fill="#EF4444" opacity="0.8" />
        <circle cx="43" cy="28" r="4" fill="#F59E0B" opacity="0.8" />
        <circle cx="56" cy="28" r="4" fill="#10B981" opacity="0.8" />
        <rect x="236" y="22" width="84" height="12" rx="6" fill="#D1FAE5" />
        <rect x="252" y="25" width="52" height="6" rx="3" fill="#0F5132" opacity="0.7" />

        <rect
          x="26"
          y="48"
          width="142"
          height="58"
          rx="10"
          fill="#FFFFFF"
          stroke="#D1E4D8"
          strokeWidth="1.2"
        />
        <rect x="38" y="60" width="56" height="7" rx="3.5" fill="#9CA3AF" opacity="0.45" />
        <rect x="38" y="75" width="84" height="12" rx="4" fill="#0F5132" />
        <circle cx="146" cy="77" r="11" fill="#D1FAE5" />
        <path
          d="M 141 77 L 145 81 L 152 73"
          fill="none"
          stroke="#0F5132"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <rect
          x="180"
          y="48"
          width="142"
          height="58"
          rx="10"
          fill="#FFFFFF"
          stroke="#D1E4D8"
          strokeWidth="1.2"
        />
        <rect x="192" y="60" width="64" height="7" rx="3.5" fill="#9CA3AF" opacity="0.45" />
        <rect x="192" y="75" width="76" height="12" rx="4" fill="#10B981" />
        <rect x="282" y="66" width="26" height="22" rx="6" fill="#FEF3C7" />
        <circle cx="295" cy="77" r="5" fill="#F59E0B" />

        <rect
          x="26"
          y="118"
          width="192"
          height="90"
          rx="10"
          fill="#FFFFFF"
          stroke="#D1E4D8"
          strokeWidth="1.2"
        />
        <rect x="38" y="130" width="74" height="7" rx="3.5" fill="#0F5132" opacity="0.75" />
        <rect x="42" y="176" width="14" height="20" rx="3" fill="#A7F3D0" />
        <rect x="64" y="164" width="14" height="32" rx="3" fill="#6EE7B7" />
        <rect x="86" y="152" width="14" height="44" rx="3" fill="#34D399" />
        <rect x="108" y="160" width="14" height="36" rx="3" fill="#10B981" />
        <rect x="130" y="140" width="14" height="56" rx="3" fill="#059669" />
        <rect x="152" y="134" width="14" height="62" rx="3" fill="#0F5132" />
        <rect x="174" y="144" width="14" height="52" rx="3" fill="#10B981" />
        <path
          d="M 48 168 L 71 156 L 93 144 L 115 152 L 137 132 L 159 126 L 181 136"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <rect
          x="228"
          y="118"
          width="94"
          height="90"
          rx="10"
          fill="#FFFFFF"
          stroke="#D1E4D8"
          strokeWidth="1.2"
        />
        <rect x="238" y="130" width="52" height="6" rx="3" fill="#0F5132" opacity="0.6" />
        <rect x="238" y="146" width="74" height="14" rx="5" fill="#ECFDF5" />
        <circle cx="248" cy="153" r="3.5" fill="#10B981" />
        <rect x="256" y="150" width="44" height="5" rx="2.5" fill="#0F5132" opacity="0.7" />
        <rect x="238" y="166" width="74" height="14" rx="5" fill="#ECFDF5" />
        <circle cx="248" cy="173" r="3.5" fill="#10B981" />
        <rect x="256" y="170" width="38" height="5" rx="2.5" fill="#0F5132" opacity="0.7" />
        <rect x="238" y="186" width="74" height="14" rx="5" fill="#FEF3C7" />
        <circle cx="248" cy="193" r="3.5" fill="#F59E0B" />
        <rect x="256" y="190" width="42" height="5" rx="2.5" fill="#92400E" opacity="0.75" />
      </g>

      {/* Floating 3D Security Shield (Top Right) */}
      <g transform="translate(415, 22)" filter="url(#cardFloat)">
        <path
          d="M 45 4 L 84 18 L 84 48 C 84 74 66 93 45 102 C 24 93 6 74 6 48 L 6 18 Z"
          fill="url(#shieldGrad)"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <rect x="33" y="46" width="24" height="20" rx="5" fill="url(#goldGrad)" />
        <path
          d="M 38 46 V 39 C 38 35 41 32 45 32 C 49 32 52 35 52 39 V 46"
          fill="none"
          stroke="#FEF3C7"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M 41 56 L 44 59 L 50 53"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Floating 3D Location Pin (Bottom Left) */}
      <g transform="translate(58, 200)" filter="url(#cardFloat)">
        <circle cx="36" cy="76" r="14" fill="#10B981" opacity="0.22" />
        <path
          d="M 36 8 C 21 8 10 19 10 34 C 10 52 36 76 36 76 C 36 76 62 52 62 34 C 62 19 51 8 36 8 Z"
          fill="url(#shieldGrad)"
          stroke="#FFFFFF"
          strokeWidth="3"
        />
        <circle cx="36" cy="33" r="10" fill="#FFFFFF" />
        <circle cx="36" cy="33" r="4.5" fill="#10B981" />
      </g>

      {/* Floating 3D Isometric Parcel Box (Bottom Right) */}
      <g transform="translate(412, 225)" filter="url(#cardFloat)">
        <polygon
          points="48,12 90,32 48,52 6,32"
          fill="url(#boxTop)"
          stroke="#A47148"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon
          points="6,32 48,52 48,96 6,76"
          fill="url(#boxLeft)"
          stroke="#A47148"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon
          points="48,52 90,32 90,76 48,96"
          fill="url(#boxRight)"
          stroke="#A47148"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon points="27,22 69,42 61,46 19,26" fill="#10B981" opacity="0.9" />
        <polygon points="56,60 80,49 80,66 56,77" fill="#FFFFFF" opacity="0.95" />
      </g>

      {/* Floating Golden Dinar Coins */}
      <g transform="translate(48, 86)" filter="url(#cardFloat)">
        <circle cx="22" cy="22" r="20" fill="url(#goldGrad)" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle
          cx="22"
          cy="22"
          r="14"
          fill="none"
          stroke="#FEF3C7"
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />
        <text
          x="22"
          y="27"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Inter, Noto Sans Arabic, sans-serif"
          fontSize="13"
          fontWeight="800"
        >
          {currency}
        </text>
      </g>

      <g transform="translate(476, 152)" filter="url(#cardFloat)">
        <circle cx="17" cy="17" r="15" fill="url(#goldGrad)" stroke="#FFFFFF" strokeWidth="2" />
        <text
          x="17"
          y="21"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Inter, Noto Sans Arabic, sans-serif"
          fontSize="10"
          fontWeight="800"
        >
          {currency}
        </text>
      </g>
    </svg>
  );
}
