export type IntegrationsAppIconId =
  | "sheets"
  | "meta"
  | "airtable"
  | "shopify"
  | "tiktok"
  | "snapchat"
  | "google-ads"
  | "google-analytics"
  | "whatsapp"
  | "telegram"
  | "woocommerce"
  | "zapier"
  | "chargily";

export function IntegrationsAppIcon({ id }: { id: IntegrationsAppIconId }) {
  switch (id) {
    case "sheets":
      return (
        <svg viewBox="0 0 24 30" className="w-6 h-7" role="img" aria-label="Google Sheets">
          <path
            d="M3 0 H16 L24 8 V27 C24 28.65 22.65 30 21 30 H3 C1.35 30 0 28.65 0 27 V3 C0 1.35 1.35 0 3 0 Z"
            fill="#0F9D58"
          />
          <path d="M16 0 L24 8 H16 V0 Z" fill="#0B7A44" />
          <rect
            x="5"
            y="13"
            width="14"
            height="11"
            rx="1"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.6"
          />
          <line x1="5" y1="18.5" x2="19" y2="18.5" stroke="#FFFFFF" strokeWidth="1.4" />
          <line x1="12" y1="13" x2="12" y2="24" stroke="#FFFFFF" strokeWidth="1.4" />
        </svg>
      );
    case "meta":
      return (
        <svg viewBox="0 0 32 22" className="w-7 h-5" role="img" aria-label="Meta">
          <defs>
            <linearGradient id="metaHubGrad" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#0081FB" />
              <stop offset="50%" stopColor="#0064E0" />
              <stop offset="100%" stopColor="#0081FB" />
            </linearGradient>
          </defs>
          <path
            d="M8.5 20 C4.2 20 1.5 16.8 1.5 12.2 C1.5 6.2 5.5 1.5 9.8 1.5 C12.9 1.5 14.9 3.8 16.5 6.6 C18.1 3.8 20.1 1.5 23.2 1.5 C27.5 1.5 31.5 6.2 31.5 12.2 C31.5 16.8 28.8 20 24.5 20 C20.9 20 18.8 17.1 16.5 12.9 C14.2 17.1 12.1 20 8.5 20 Z M9.8 4.8 C7.3 4.8 4.8 8.2 4.8 12.1 C4.8 15.0 6.2 16.7 8.5 16.7 C10.7 16.7 12.4 14.4 14.5 10.2 C12.7 6.9 11.4 4.8 9.8 4.8 Z M23.2 4.8 C21.6 4.8 20.3 6.9 18.5 10.2 C20.6 14.4 22.3 16.7 24.5 16.7 C26.8 16.7 28.2 15.0 28.2 12.1 C28.2 8.2 25.7 4.8 23.2 4.8 Z"
            fill="url(#metaHubGrad)"
          />
        </svg>
      );
    case "airtable":
      return (
        <svg viewBox="0 0 36 30" className="w-7 h-6" role="img" aria-label="Airtable">
          <path
            d="M16.1 1.3 L3.3 6.6 C2.7 6.8 2.7 7.7 3.3 7.9 L16.2 13.1 C17.3 13.5 18.7 13.5 19.8 13.1 L32.7 7.9 C33.3 7.7 33.3 6.8 32.7 6.6 L19.9 1.3 C18.7 0.8 17.3 0.8 16.1 1.3 Z"
            fill="#FCB400"
          />
          <path
            d="M19.2 15.2 V28.1 C19.2 28.6 19.7 28.9 20.2 28.7 L34.4 23.2 C34.8 23 35 22.7 35 22.3 V9.4 C35 8.9 34.5 8.6 34 8.8 L19.8 14.3 C19.4 14.5 19.2 14.8 19.2 15.2 Z"
            fill="#18BFFF"
          />
          <path
            d="M16.5 15.8 L12.8 17.6 L2.1 22.8 C1.6 23 1 22.6 1 22.1 V9.7 C1 9.2 1.5 8.9 2 9.1 L16.2 14.6 C16.9 14.9 17.1 15.5 16.5 15.8 Z"
            fill="#F82B60"
          />
        </svg>
      );
    case "shopify":
      return (
        <svg viewBox="0 0 28 30" className="w-6 h-7" role="img" aria-label="Shopify">
          <path
            d="M22.2 6.8 C22.1 6.4 21.8 6.2 21.5 6.2 C21.2 6.2 19.4 6.1 19.4 6.1 C19.4 6.1 17.9 4.6 17.7 4.4 C17.5 4.2 17.1 4.2 17 4.3 L16.1 4.6 C15.7 3.4 14.9 2.2 13.4 2.2 C13.3 2.2 13.2 2.2 13.1 2.2 C12.7 1.7 12.1 1.4 11.6 1.4 C8.8 1.4 7.5 4.9 7.1 6.7 C5.5 7.2 4.4 7.5 4.3 7.6 C3.4 7.9 3.4 7.9 3.3 8.8 C3.2 9.4 1.3 24.4 1.3 24.4 L18 27.5 L25.6 25.8 C25.6 25.8 22.3 7.2 22.2 6.8 Z"
            fill="#95BF47"
          />
          <path
            d="M18 27.5 L25.6 25.8 C25.6 25.8 22.3 7.2 22.2 6.8 C22.1 6.4 21.8 6.2 21.5 6.2 C21.2 6.2 19.4 6.1 19.4 6.1 L18 27.5 Z"
            fill="#5E8E3E"
          />
          <path
            d="M14.2 11.4 L13.4 13.9 C13.4 13.9 12.4 13.4 11.3 13.4 C9.6 13.4 9.5 14.4 9.5 14.7 C9.5 16.1 13.2 16.6 13.2 19.9 C13.2 22.4 11.6 24 9.4 24 C6.8 24 5.5 22.4 5.5 22.4 L6.2 20.1 C6.2 20.1 7.6 21.3 8.8 21.3 C9.6 21.3 9.9 20.7 9.9 20.2 C9.9 18.4 6.9 18.3 6.9 15.3 C6.9 12.9 8.7 10.6 12.2 10.6 C13.5 10.6 14.2 11.4 14.2 11.4 Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 44 44" className="w-11 h-11" role="img" aria-label="TikTok">
          <rect width="44" height="44" fill="#000000" />
          <g transform="translate(10, 10)">
            <path
              d="M16.8 3.2 C17.5 5.1 19.1 6.5 21 6.8 V9.9 C19.3 9.9 17.8 9.3 16.5 8.4 V15.4 C16.5 18.8 13.7 21.5 10.3 21.5 C6.9 21.5 4.2 18.8 4.2 15.4 C4.2 12.1 6.8 9.4 10.1 9.3 V12.5 C8.6 12.6 7.4 13.8 7.4 15.4 C7.4 17 8.7 18.3 10.3 18.3 C12 18.3 13.3 17 13.3 15.3 V2.5 H16.5 C16.5 2.7 16.6 3 16.8 3.2 Z"
              fill="#25F4EE"
              transform="translate(-1.1,-0.8)"
            />
            <path
              d="M16.8 3.2 C17.5 5.1 19.1 6.5 21 6.8 V9.9 C19.3 9.9 17.8 9.3 16.5 8.4 V15.4 C16.5 18.8 13.7 21.5 10.3 21.5 C6.9 21.5 4.2 18.8 4.2 15.4 C4.2 12.1 6.8 9.4 10.1 9.3 V12.5 C8.6 12.6 7.4 13.8 7.4 15.4 C7.4 17 8.7 18.3 10.3 18.3 C12 18.3 13.3 17 13.3 15.3 V2.5 H16.5 C16.5 2.7 16.6 3 16.8 3.2 Z"
              fill="#FE2C55"
              transform="translate(1.1,0.8)"
            />
            <path
              d="M16.8 3.2 C17.5 5.1 19.1 6.5 21 6.8 V9.9 C19.3 9.9 17.8 9.3 16.5 8.4 V15.4 C16.5 18.8 13.7 21.5 10.3 21.5 C6.9 21.5 4.2 18.8 4.2 15.4 C4.2 12.1 6.8 9.4 10.1 9.3 V12.5 C8.6 12.6 7.4 13.8 7.4 15.4 C7.4 17 8.7 18.3 10.3 18.3 C12 18.3 13.3 17 13.3 15.3 V2.5 H16.5 C16.5 2.7 16.6 3 16.8 3.2 Z"
              fill="#FFFFFF"
              transform="translate(-1.1,-0.8)"
            />
          </g>
        </svg>
      );
    case "snapchat":
      return (
        <svg viewBox="0 0 28 28" className="w-11 h-11" role="img" aria-label="Snapchat">
          <rect width="28" height="28" fill="#FFFC00" />
          <path
            d="M14 6.5 C11.6 6.5 10.1 8.1 10.1 10.6 C10.1 11.4 10.2 12.1 10.3 12.6 C9.8 12.9 9.2 12.7 8.9 12.6 C8.6 12.5 8.2 12.7 8.2 13.1 C8.2 13.5 8.8 13.8 9.4 14.1 C9.8 14.3 10.1 14.6 9.8 15.2 C9.1 16.6 7.8 17.5 6.4 17.8 C6.1 17.9 6 18.3 6.3 18.5 C7.1 19 8.2 19.3 9.2 19.4 C9.5 19.4 9.7 19.8 9.8 20.1 C9.9 20.4 10.2 20.5 10.6 20.4 C11.4 20.2 12.4 20.5 13.2 21.1 C13.7 21.5 14.3 21.5 14.8 21.1 C15.6 20.5 16.6 20.2 17.4 20.4 C17.8 20.5 18.1 20.4 18.2 20.1 C18.3 19.8 18.5 19.4 18.8 19.4 C19.8 19.3 20.9 19 21.7 18.5 C22 18.3 21.9 17.9 21.6 17.8 C20.2 17.5 18.9 16.6 18.2 15.2 C17.9 14.6 18.2 14.3 18.6 14.1 C19.2 13.8 19.8 13.5 19.8 13.1 C19.8 12.7 19.4 12.5 19.1 12.6 C18.8 12.7 18.2 12.9 17.7 12.6 C17.8 12.1 17.9 11.4 17.9 10.6 C17.9 8.1 16.4 6.5 14 6.5 Z"
            fill="#FFFFFF"
            stroke="#000000"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "google-ads":
      return (
        <svg viewBox="0 0 28 26" className="w-7 h-7" role="img" aria-label="Google Ads">
          <path
            d="M3.2 20.5 L11.4 5.8 C12.5 3.9 15.2 3.9 16.3 5.8 L10.3 16.6 L6.8 22.8 C5.7 24.7 2.9 23.8 3.2 20.5 Z"
            fill="#FBBC05"
          />
          <path
            d="M24.8 20.5 L16.6 5.8 C15.5 3.9 12.8 3.9 11.7 5.8 L19.9 20.5 C21 22.4 23.7 22.4 24.8 20.5 Z"
            fill="#4285F4"
          />
          <circle cx="6.2" cy="20.4" r="3.4" fill="#34A853" />
        </svg>
      );
    case "google-analytics":
      return (
        <svg viewBox="0 0 28 26" className="w-7 h-7" role="img" aria-label="Google Analytics 4">
          <rect x="2" y="16" width="5" height="7" rx="1" fill="#F2B300" />
          <rect x="10" y="10" width="5" height="13" rx="1" fill="#4285F4" />
          <rect x="18" y="6" width="5" height="17" rx="1" fill="#34A853" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg viewBox="0 0 44 44" className="w-11 h-11" role="img" aria-label="WhatsApp Business">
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
    case "telegram":
      return (
        <svg viewBox="0 0 44 44" className="w-11 h-11" role="img" aria-label="Telegram">
          <rect width="44" height="44" fill="#26A5E4" />
          <path
            d="M31.2 14.2 L27.6 30.8 C27.3 31.9 26.7 32.2 25.7 31.6 L20.4 27.7 L17.9 30.1 C17.6 30.4 17.3 30.7 16.8 30.7 L17.1 25.2 L27.1 16.1 C27.6 15.6 27 15.4 26.4 15.8 L14 23.6 L8.6 21.9 C7.5 21.6 7.5 20.8 8.8 20.2 L29.7 12.1 C30.6 11.7 31.5 12.3 31.2 14.2 Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case "woocommerce":
      return (
        <svg viewBox="0 0 44 44" className="w-11 h-11" role="img" aria-label="WooCommerce">
          <rect width="44" height="44" fill="#7F54B3" />
          <path
            d="M8.5 16.5 L11.5 27.5 L14.5 20.0 L17.5 27.5 L20.5 16.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse
            cx="26.2"
            cy="22.0"
            rx="3.4"
            ry="4.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.3"
          />
          <ellipse
            cx="35.6"
            cy="22.0"
            rx="3.4"
            ry="4.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.3"
          />
        </svg>
      );
    case "zapier":
      return (
        <svg viewBox="0 0 44 44" className="w-11 h-11" role="img" aria-label="Zapier">
          <rect width="44" height="44" fill="#FF4F00" />
          <path
            d="M22 9 V17 M22 27 V35 M9 22 H17 M27 22 H35 M12.8 12.8 L18.5 18.5 M25.5 25.5 L31.2 31.2 M31.2 12.8 L25.5 18.5 M18.5 25.5 L12.8 31.2"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case "chargily":
      return (
        <svg viewBox="0 0 44 44" className="w-11 h-11" role="img" aria-label="Chargily Pay">
          <rect width="44" height="44" fill="#0F172A" />
          <path
            d="M24.8 9.0 L14.5 23.8 H22.0 L19.2 35.0 L29.5 20.2 H22.0 L24.8 9.0 Z"
            fill="#00C48C"
          />
        </svg>
      );
    default:
      return null;
  }
}
