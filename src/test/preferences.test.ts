import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS_PREFERENCES,
  PREF_AUTO_CONFIRM,
  PREF_LOW_STOCK_ALERT,
  PREF_SMS_AUTO_STATUS,
  PREF_SMS_ON_DELIVERY,
  readFlag,
  readSettingsPreferences,
  writeFlag,
} from "@/lib/preferences";

describe("settings preferences", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("falls back when no preference is stored", () => {
    expect(readSettingsPreferences()).toEqual(DEFAULT_SETTINGS_PREFERENCES);
    expect(readFlag("missing_preference", true)).toBe(true);
    expect(readFlag("missing_preference", false)).toBe(false);
  });

  it("persists boolean flags as 1/0", () => {
    writeFlag(PREF_AUTO_CONFIRM, false);
    writeFlag(PREF_SMS_ON_DELIVERY, true);
    writeFlag(PREF_SMS_AUTO_STATUS, false);
    writeFlag(PREF_LOW_STOCK_ALERT, false);

    expect(window.localStorage.getItem(PREF_AUTO_CONFIRM)).toBe("0");
    expect(window.localStorage.getItem(PREF_SMS_ON_DELIVERY)).toBe("1");
    expect(window.localStorage.getItem(PREF_SMS_AUTO_STATUS)).toBe("0");
    expect(window.localStorage.getItem(PREF_LOW_STOCK_ALERT)).toBe("0");
    expect(readSettingsPreferences()).toEqual({
      autoConfirm: false,
      smsOnDelivery: true,
      smsAutoStatus: false,
      lowStockAlert: false,
    });
  });

  it("treats any value other than '1' as false", () => {
    window.localStorage.setItem(PREF_AUTO_CONFIRM, "yes");
    window.localStorage.setItem(PREF_SMS_ON_DELIVERY, "0");

    expect(readFlag(PREF_AUTO_CONFIRM, true)).toBe(false);
    expect(readFlag(PREF_SMS_ON_DELIVERY, true)).toBe(false);
  });
});
