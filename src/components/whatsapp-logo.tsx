import { type ReactNode } from "react";

/**
 * Official WhatsApp logo — green speech bubble with white phone handset.
 * viewBox: 0 0 44 44  (from integrations-app-icons.tsx, scaled for UI use)
 */
export function WhatsAppLogo({
  className = "h-5 w-5",
  ariaLabel = "WhatsApp",
}: { className?: string; ariaLabel?: string }) {
  return (
    <svg
      viewBox="0 0 44 44"
      className={className}
      aria-label={ariaLabel}
      role="img"
    >
      <rect width="44" height="44" fill="#25D366" />
      <g transform="translate(8, 8)">
        <path
          d="M14 2.5 C7.6 2.5 2.5 7.6 2.5 14 C2.5 16.2 3.1 18.2 4.2 19.9 L2.7 25.3 L8.3 23.8 C9.9 24.8 11.9 25.4 14 25.4 C20.4 25.4 25.5 20.3 25.5 13.9 C25.5 7.6 20.4 2.5 14 2.5 Z"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M10.4 8.9 C10.1 8.3 9.8 8.3 9.5 8.3 H8.7 C8.4 8.3 7.9 8.4 7.5 8.9 C7.1 9.4 6.1 10.3 6.1 12.2 C6.1 14.1 7.5 15.9 7.7 16.2 C7.9 16.5 10.4 20.5 14.4 22.1 C17.7 23.4 18.4 23.1 19.1 23 C19.8 22.9 21.4 22 21.7 21.1 C22 20.2 22 19.4 21.9 19.2 C21.8 19 21.5 18.9 21 18.7 C20.5 18.4 18.2 17.3 17.8 17.1 C17.4 17 17.1 16.9 16.8 17.4 C16.5 17.9 15.7 18.9 15.4 19.2 C15.1 19.5 14.9 19.5 14.4 19.3 C13.9 19 12.3 18.5 10.4 16.8 C8.9 15.5 7.9 13.9 7.6 13.4 C7.3 12.9 7.6 12.6 7.8 12.4 C8 12.2 8.3 11.8 8.6 11.5 C8.8 11.2 8.9 11 9.1 10.7 C9.3 10.4 9.2 10.1 9 9.8 L10.4 8.9 Z"
          fill="#FFFFFF"
          transform="translate(0.5,-0.5)"
        />
      </g>
    </svg>
  );
}