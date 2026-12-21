import { useT } from "@/hooks/use-language";

export function IntegrationsIllustration() {
  const t = useT();
  return (
    <svg
      viewBox="0 0 360 220"
      direction="ltr"
      className="w-full max-w-[360px] h-auto"
      role="img"
      aria-label={t.integrations.illustrationAriaLabel}
    >
      <defs>
        <linearGradient id="hubBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F0FDF4"></stop>
          <stop offset="100%" stopColor="#EFF6FF"></stop>
        </linearGradient>
        <linearGradient id="centerHubGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#047857"></stop>
          <stop offset="100%" stopColor="#059669"></stop>
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="352"
        height="212"
        rx="18"
        fill="url(#hubBgGrad)"
        stroke="#E2E8F0"
        strokeWidth="1.5"
      ></rect>
      <circle
        cx="180"
        cy="110"
        r="78"
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="1.2"
        strokeDasharray="5 5"
      ></circle>
      <circle cx="180" cy="110" r="52" fill="none" stroke="#A7F3D0" strokeWidth="1.2"></circle>
      <path
        d="M92 58 Q135 66 156 92"
        fill="none"
        stroke="#10B981"
        strokeWidth="2"
        strokeLinecap="round"
      ></path>
      <path
        d="M268 58 Q225 66 204 92"
        fill="none"
        stroke="#3B82F6"
        strokeWidth="2"
        strokeLinecap="round"
      ></path>
      <path
        d="M92 162 Q135 154 156 128"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinecap="round"
      ></path>
      <path
        d="M268 162 Q225 154 204 128"
        fill="none"
        stroke="#8B5CF6"
        strokeWidth="2"
        strokeLinecap="round"
      ></path>
      <circle cx="126" cy="74" r="3.5" fill="#10B981"></circle>
      <circle cx="234" cy="74" r="3.5" fill="#3B82F6"></circle>
      <circle cx="126" cy="146" r="3.5" fill="#F59E0B"></circle>
      <circle cx="234" cy="146" r="3.5" fill="#8B5CF6"></circle>
      <rect x="144" y="76" width="72" height="68" rx="16" fill="url(#centerHubGrad)"></rect>
      <rect
        x="152"
        y="84"
        width="56"
        height="52"
        rx="12"
        fill="none"
        stroke="#A7F3D0"
        strokeWidth="1.2"
        strokeOpacity="0.6"
      ></rect>
      <path
        d="M180 94 L192 101 V113 C192 120 186.5 125.5 180 128 C173.5 125.5 168 120 168 113 V101 L180 94 Z"
        fill="#FFFFFF"
      ></path>
      <path
        d="M175.5 111 L179 114.5 L185.5 107.5"
        fill="none"
        stroke="#047857"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      ></path>
      <rect
        x="34"
        y="30"
        width="68"
        height="48"
        rx="12"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.4"
      ></rect>
      <rect x="46" y="42" width="18" height="22" rx="3" fill="#0F9D58"></rect>
      <line x1="50" y1="50" x2="60" y2="50" stroke="#FFFFFF" strokeWidth="1.6"></line>
      <line x1="50" y1="56" x2="60" y2="56" stroke="#FFFFFF" strokeWidth="1.6"></line>
      <rect x="70" y="45" width="22" height="5" rx="2.5" fill="#E2E8F0"></rect>
      <rect x="70" y="54" width="16" height="5" rx="2.5" fill="#BBF7D0"></rect>
      <rect
        x="258"
        y="30"
        width="68"
        height="48"
        rx="12"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.4"
      ></rect>
      <circle cx="277" cy="54" r="10" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="1.6"></circle>
      <path
        d="M273 54 L276 57 L282 51"
        fill="none"
        stroke="#2563EB"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      ></path>
      <rect x="293" y="45" width="24" height="5" rx="2.5" fill="#DBEAFE"></rect>
      <rect x="293" y="54" width="18" height="5" rx="2.5" fill="#E2E8F0"></rect>
      <rect
        x="34"
        y="142"
        width="68"
        height="48"
        rx="12"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.4"
      ></rect>
      <rect
        x="45"
        y="155"
        width="20"
        height="20"
        rx="5"
        fill="#FEF3C7"
        stroke="#F59E0B"
        strokeWidth="1.5"
      ></rect>
      <path
        d="M51 165 H59 M55 161 V169"
        stroke="#D97706"
        strokeWidth="1.8"
        strokeLinecap="round"
      ></path>
      <rect x="71" y="157" width="21" height="5" rx="2.5" fill="#FDE68A"></rect>
      <rect x="71" y="166" width="15" height="5" rx="2.5" fill="#E2E8F0"></rect>
      <rect
        x="258"
        y="142"
        width="68"
        height="48"
        rx="12"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.4"
      ></rect>
      <rect
        x="269"
        y="155"
        width="20"
        height="20"
        rx="6"
        fill="#DCFCE7"
        stroke="#22C55E"
        strokeWidth="1.5"
      ></rect>
      <path
        d="M275 165 L278 168 L284 162"
        fill="none"
        stroke="#16A34A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      ></path>
      <rect x="295" y="157" width="22" height="5" rx="2.5" fill="#E2E8F0"></rect>
      <rect x="295" y="166" width="16" height="5" rx="2.5" fill="#DDD6FE"></rect>
    </svg>
  );
}
