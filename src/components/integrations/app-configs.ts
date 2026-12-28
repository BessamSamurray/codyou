import type { TranslationBundle } from "@/lib/i18n";

export type IntegrationsText = TranslationBundle["integrations"];

export const APP_INTEGRATION_TYPES = [
  "google_sheets",
  "meta_pixel",
  "tiktok",
  "snapchat",
  "google_ads",
  "google_analytics",
  "whatsapp",
  "telegram",
  "zapier",
  "chargily",
] as const;

export type AppIntegrationType = (typeof APP_INTEGRATION_TYPES)[number];

/** Names of secret fields the server reports as stored (values never reach the browser). */
export function configuredSecretFields(settings: unknown): string[] {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return [];
  const raw = (settings as Record<string, unknown>)["_secret_fields"];
  return typeof raw === "string" && raw.trim() ? raw.trim().split(",").filter(Boolean) : [];
}

export interface FieldConfig {
  key: string;
  labelKey: keyof IntegrationsText;
  placeholder?: string;
  secret?: boolean;
  required?: boolean;
  type?: "text" | "password" | "url";
}

export interface AppConfig {
  app: AppIntegrationType;
  nameKey: keyof IntegrationsText;
  descKey: keyof IntegrationsText;
  helpKey: keyof IntegrationsText;
  fields: FieldConfig[];
  canSync?: boolean;
  showInboundApi?: boolean;
  showSheetsScript?: boolean;
  showChargilyCheckout?: boolean;
  showChargilyWebhook?: boolean;
}

export const APP_CONFIGS: Record<AppIntegrationType, AppConfig> = {
  google_sheets: {
    app: "google_sheets",
    nameKey: "appGoogleSheets",
    descKey: "appGoogleSheetsDesc",
    helpKey: "appHelpSheets",
    canSync: true,
    showSheetsScript: true,
    fields: [
      {
        key: "web_app_url",
        labelKey: "fieldWebAppUrl",
        placeholder: "https://script.google.com/macros/s/.../exec",
        type: "url",
        required: true,
      },
      { key: "shared_secret", labelKey: "fieldSharedSecret", secret: true },
    ],
  },
  meta_pixel: {
    app: "meta_pixel",
    nameKey: "appMetaPixel",
    descKey: "appMetaPixelDesc",
    helpKey: "appHelpMeta",
    canSync: true,
    fields: [
      { key: "pixel_id", labelKey: "fieldPixelId", placeholder: "123456789012345", required: true },
      { key: "access_token", labelKey: "fieldAccessToken", secret: true, required: true },
      { key: "test_event_code", labelKey: "fieldTestEventCode", placeholder: "TEST12345" },
    ],
  },
  tiktok: {
    app: "tiktok",
    nameKey: "appTiktok",
    descKey: "appTiktokDesc",
    helpKey: "appHelpTiktok",
    canSync: true,
    fields: [
      {
        key: "pixel_code",
        labelKey: "fieldPixelCode",
        placeholder: "CXXXXXXXXXXXX",
        required: true,
      },
      { key: "access_token", labelKey: "fieldAccessToken", secret: true, required: true },
      { key: "test_event_code", labelKey: "fieldTestEventCode", placeholder: "TEST12345" },
    ],
  },
  snapchat: {
    app: "snapchat",
    nameKey: "appSnapchat",
    descKey: "appSnapchatDesc",
    helpKey: "appHelpSnapchat",
    canSync: true,
    fields: [
      {
        key: "pixel_id",
        labelKey: "fieldPixelId",
        placeholder: "xxxxxxxx-xxxx-xxxx",
        required: true,
      },
      { key: "access_token", labelKey: "fieldAccessToken", secret: true, required: true },
      { key: "test_event_code", labelKey: "fieldTestEventCode", placeholder: "TEST12345" },
    ],
  },
  google_ads: {
    app: "google_ads",
    nameKey: "appGoogleAds",
    descKey: "appGoogleAdsDesc",
    helpKey: "appHelpGoogleAds",
    canSync: true,
    fields: [
      {
        key: "customer_id",
        labelKey: "fieldCustomerId",
        placeholder: "123-456-7890",
        required: true,
      },
      {
        key: "conversion_action_id",
        labelKey: "fieldConversionActionId",
        placeholder: "123456789",
        required: true,
      },
      { key: "login_customer_id", labelKey: "fieldLoginCustomerId", placeholder: "1234567890" },
      { key: "developer_token", labelKey: "fieldDeveloperToken", secret: true, required: true },
      { key: "client_id", labelKey: "fieldOAuthClientId", secret: true, required: true },
      { key: "client_secret", labelKey: "fieldOAuthClientSecret", secret: true, required: true },
      { key: "refresh_token", labelKey: "fieldRefreshToken", secret: true, required: true },
    ],
  },
  google_analytics: {
    app: "google_analytics",
    nameKey: "appGoogleAnalytics",
    descKey: "appGoogleAnalyticsDesc",
    helpKey: "appHelpGoogleAnalytics",
    canSync: true,
    fields: [
      {
        key: "measurement_id",
        labelKey: "fieldMeasurementId",
        placeholder: "G-XXXXXXXXXX",
        required: true,
      },
    ],
  },
  whatsapp: {
    app: "whatsapp",
    nameKey: "appWhatsapp",
    descKey: "appWhatsappDesc",
    helpKey: "appHelpWhatsapp",
    fields: [
      {
        key: "phone_number_id",
        labelKey: "fieldPhoneNumberId",
        placeholder: "1234567890",
        required: true,
      },
      { key: "access_token", labelKey: "fieldAccessToken", secret: true, required: true },
      { key: "template_name", labelKey: "fieldTemplateName", placeholder: "order_confirmation" },
      { key: "template_lang", labelKey: "fieldTemplateLang", placeholder: "ar" },
      { key: "test_phone", labelKey: "fieldTestPhone", placeholder: "0550123456" },
    ],
  },
  telegram: {
    app: "telegram",
    nameKey: "appTelegram",
    descKey: "appTelegramDesc",
    helpKey: "appHelpTelegram",
    fields: [
      {
        key: "bot_token",
        labelKey: "fieldBotToken",
        placeholder: "123456:ABC-DEF...",
        secret: true,
        required: true,
      },
      { key: "chat_id", labelKey: "fieldChatId", placeholder: "-1001234567890", required: true },
    ],
  },
  zapier: {
    app: "zapier",
    nameKey: "appZapier",
    descKey: "appZapierDesc",
    helpKey: "appHelpZapier",
    showInboundApi: true,
    fields: [
      {
        key: "outbound_url",
        labelKey: "fieldOutboundUrl",
        placeholder: "https://hooks.zapier.com/hooks/catch/...",
        type: "url",
      },
      { key: "signing_secret", labelKey: "fieldSigningSecret", secret: true },
    ],
  },
  chargily: {
    app: "chargily",
    nameKey: "appChargily",
    descKey: "appChargilyDesc",
    helpKey: "appHelpChargily",
    showChargilyCheckout: true,
    showChargilyWebhook: true,
    fields: [
      {
        key: "secret_key",
        labelKey: "fieldSecretKey",
        placeholder: "test_sk_... or sk_...",
        secret: true,
        required: true,
      },
      { key: "success_url", labelKey: "fieldSuccessUrl", placeholder: "https://...", type: "url" },
      { key: "failure_url", labelKey: "fieldFailureUrl", placeholder: "https://...", type: "url" },
    ],
  },
};
