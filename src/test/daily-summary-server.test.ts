import { describe, expect, it } from "vitest";
import {
  buildDailySummaryText,
  buildWhatsAppMessagePayload,
  dailySummaryMetrics,
  localDayKey,
  localHHMM,
  normalizeWaPhone,
  shouldSendSummary,
  summaryLang,
  SUMMARY_LABELS,
} from "../../supabase/functions/_shared/daily-summary";

const stats = {
  total_orders: 20,
  revenue: 125000,
  net_profit: 40000,
  orders_by_status: {
    new: 5,
    confirmed: 6,
    shipped: 3,
    delivered: 5,
    returned: 1,
    canceled: 0,
  },
};

describe("dailySummaryMetrics (server twin)", () => {
  it("matches the frontend derivation", () => {
    expect(dailySummaryMetrics(stats)).toEqual({
      totalOrders: 20,
      confirmed: 14,
      delivered: 5,
      returned: 1,
      revenue: 125000,
      netProfit: 40000,
      confirmRate: 70,
    });
  });

  it("returns zeros for a null payload", () => {
    expect(dailySummaryMetrics(null)).toEqual({
      totalOrders: 0,
      confirmed: 0,
      delivered: 0,
      returned: 0,
      revenue: 0,
      netProfit: 0,
      confirmRate: 0,
    });
  });
});

describe("buildDailySummaryText", () => {
  it("renders every metric line in Arabic", () => {
    const text = buildDailySummaryText({
      storeName: "متجري",
      date: new Date(Date.UTC(2026, 11, 2)),
      lang: "ar",
      metrics: dailySummaryMetrics(stats),
    });
    expect(text).toContain("ملخص اليوم — متجري");
    expect(text).toContain("الطلبات: 20");
    expect(text).toContain("المؤكدة: 14");
    expect(text).toContain("نسبة التأكيد: 70.0%");
    expect(text).toContain("أُرسل من COD YOU");
  });

  it("formats currency as DA in English", () => {
    const text = buildDailySummaryText({
      storeName: "Shop",
      date: new Date(Date.UTC(2026, 11, 2)),
      lang: "en",
      metrics: dailySummaryMetrics(stats),
    });
    expect(text).toContain("Revenue:");
    expect(text).toContain("DA");
    expect(text).toContain("Sent from COD YOU");
  });

  it("falls back to COD YOU when the store name is blank", () => {
    const text = buildDailySummaryText({
      storeName: "  ",
      date: new Date(Date.UTC(2026, 11, 2)),
      lang: "fr",
      metrics: dailySummaryMetrics(null),
    });
    expect(text).toContain("COD YOU");
    expect(text).toContain("Résumé du jour");
  });
});

describe("normalizeWaPhone", () => {
  it("converts Algerian formats to 213…", () => {
    expect(normalizeWaPhone("0550123456")).toBe("213550123456");
    expect(normalizeWaPhone("+213 550 123 456")).toBe("213550123456");
    expect(normalizeWaPhone("00213550123456")).toBe("213550123456");
    expect(normalizeWaPhone("213550123456")).toBe("213550123456");
  });

  it("rejects invalid numbers", () => {
    expect(normalizeWaPhone("12345")).toBeNull();
    expect(normalizeWaPhone("0450123456")).toBeNull();
    expect(normalizeWaPhone(null)).toBeNull();
    expect(normalizeWaPhone("")).toBeNull();
  });
});

describe("shouldSendSummary", () => {
  const tz = "Africa/Algiers";
  // 2026-12-02 21:30 local (Algiers is UTC+1 year-round).
  const now = new Date(Date.UTC(2026, 11, 2, 20, 30));

  it("sends once the scheduled time has passed", () => {
    expect(shouldSendSummary(now, "20:00", null, tz)).toBe(true);
    expect(shouldSendSummary(now, "21:30", null, tz)).toBe(true);
  });

  it("waits until the scheduled time", () => {
    expect(shouldSendSummary(now, "22:00", null, tz)).toBe(false);
  });

  it("never sends twice in the same local day", () => {
    expect(shouldSendSummary(now, "20:00", "2026-12-02", tz)).toBe(false);
  });

  it("catches up on a new day after a missed run", () => {
    expect(shouldSendSummary(now, "20:00", "2026-12-01", tz)).toBe(true);
  });

  it("rejects malformed times", () => {
    expect(shouldSendSummary(now, "9pm", null, tz)).toBe(false);
    expect(shouldSendSummary(now, "", null, tz)).toBe(false);
  });
});

describe("local time helpers", () => {
  it("computes the Algiers calendar day", () => {
    expect(localDayKey(new Date(Date.UTC(2026, 11, 2, 20, 30)), "Africa/Algiers")).toBe(
      "2026-12-02",
    );
    // 23:30 UTC = next day in Algiers (UTC+1).
    expect(localDayKey(new Date(Date.UTC(2026, 11, 2, 23, 30)), "Africa/Algiers")).toBe(
      "2026-12-03",
    );
  });

  it("formats the 24h clock", () => {
    expect(localHHMM(new Date(Date.UTC(2026, 11, 2, 20, 5)), "Africa/Algiers")).toBe("21:05");
  });
});

describe("summaryLang", () => {
  it("defaults to Arabic and accepts known languages", () => {
    expect(summaryLang(undefined)).toBe("ar");
    expect(summaryLang("fr")).toBe("fr");
    expect(summaryLang("en")).toBe("en");
    expect(summaryLang("de")).toBe("ar");
  });

  it("defines labels for all three languages", () => {
    for (const lang of ["ar", "fr", "en"] as const) {
      expect(SUMMARY_LABELS[lang].title).toBeTruthy();
      expect(SUMMARY_LABELS[lang].footer).toBeTruthy();
    }
  });
});

describe("buildWhatsAppMessagePayload", () => {
  it("sends plain text when no template is configured", () => {
    expect(
      buildWhatsAppMessagePayload({ to: "213550123456", body: "Summary", lang: "ar" }),
    ).toEqual({
      messaging_product: "whatsapp",
      type: "text",
      to: "213550123456",
      text: { preview_url: false, body: "Summary" },
    });
  });

  it("sends the summary as a single body parameter when a template is configured", () => {
    expect(
      buildWhatsAppMessagePayload({
        to: "213550123456",
        body: "Daily summary",
        lang: "fr",
        templateName: "daily_summary",
        templateLang: "fr",
      }),
    ).toEqual({
      messaging_product: "whatsapp",
      type: "template",
      to: "213550123456",
      template: {
        name: "daily_summary",
        language: { code: "fr" },
        components: [{ type: "body", parameters: [{ type: "text", text: "Daily summary" }] }],
      },
    });
  });

  it("falls back to the summary language and trims the template name", () => {
    const payload = buildWhatsAppMessagePayload({
      to: "213550123456",
      body: "ملخص",
      lang: "ar",
      templateName: "  daily_summary  ",
      templateLang: "  ",
    });
    expect(payload.type).toBe("template");
    if (payload.type === "template") {
      expect(payload.template.name).toBe("daily_summary");
      expect(payload.template.language.code).toBe("ar");
    }
  });
});
