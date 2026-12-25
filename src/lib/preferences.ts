export const PREF_AUTO_CONFIRM = "settings_auto_confirm";
export const PREF_SMS_ON_DELIVERY = "settings_sms_on_delivery";
export const PREF_SMS_AUTO_STATUS = "settings_sms_auto_status";
export const PREF_LOW_STOCK_ALERT = "settings_low_stock_alert";

export interface SettingsPreferences {
  autoConfirm: boolean;
  smsOnDelivery: boolean;
  smsAutoStatus: boolean;
  lowStockAlert: boolean;
}

export const DEFAULT_SETTINGS_PREFERENCES: SettingsPreferences = {
  autoConfirm: true,
  smsOnDelivery: true,
  smsAutoStatus: true,
  lowStockAlert: true,
};

/** Read a stored boolean flag, falling back when unset or unavailable. */
export function readFlag(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : raw === "1";
  } catch {
    return fallback;
  }
}

/** Persist a boolean flag as "1"/"0" for the current browser. */
export function writeFlag(key: string, value: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // Ignore storage errors (private mode / quota / unavailable).
  }
}

export function readSettingsPreferences(): SettingsPreferences {
  return {
    autoConfirm: readFlag(PREF_AUTO_CONFIRM, DEFAULT_SETTINGS_PREFERENCES.autoConfirm),
    smsOnDelivery: readFlag(PREF_SMS_ON_DELIVERY, DEFAULT_SETTINGS_PREFERENCES.smsOnDelivery),
    smsAutoStatus: readFlag(PREF_SMS_AUTO_STATUS, DEFAULT_SETTINGS_PREFERENCES.smsAutoStatus),
    lowStockAlert: readFlag(PREF_LOW_STOCK_ALERT, DEFAULT_SETTINGS_PREFERENCES.lowStockAlert),
  };
}
