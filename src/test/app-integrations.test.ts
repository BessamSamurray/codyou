import { describe, expect, it } from "vitest";
import {
  buildOrderSummary,
  chargilyBaseUrl,
  createChargilyCheckout,
  dispatchOrderEvent,
  dispatchToApp,
  extractGclid,
  hmacSha256Hex,
  mergeAppConfig,
  saveIntegrationConfig,
  sendGoogleAdsConversion,
  sendMetaPurchase,
  sendSheetsRows,
  sendSnapchatPurchase,
  sendTelegramMessage,
  sendTikTokPurchase,
  sendWhatsAppMessage,
  sendZapierWebhook,
  sha256HexText,
  syncApp,
  testChargilyConnection,
  toE164Digits,
  validateAppConfig,
  verifyHmacSha256Hex,
  type OrderSummary,
} from "../../supabase/functions/_shared/app-integrations.ts";
import { handleIntegrationHub } from "../../supabase/functions/integration-hub/handler.ts";
import { handleChargilyWebhook } from "../../supabase/functions/_shared/chargily.ts";

const STORE_ID = "11111111-1111-4111-8111-111111111111";
const ORDER_ID = "22222222-2222-4222-8222-222222222222";

interface FakeState {
  integrations: Record<string, any>[];
  secrets: Record<string, string>;
  orders: Record<string, any>[];
  order_items: Record<string, any>[];
  stores: Record<string, any>[];
  events: Record<string, any>[];
  intake_logs: Record<string, any>[];
  role: string | null;
  userId: string;
  nextId: number;
}

function createState(overrides: Partial<FakeState> = {}): FakeState {
  return {
    integrations: [],
    secrets: {},
    orders: [],
    order_items: [],
    stores: [{ id: STORE_ID, name: "Test Store", owner_id: "user-1" }],
    events: [],
    intake_logs: [],
    role: null,
    userId: "user-1",
    nextId: 1,
    ...overrides,
  };
}

function createAdmin(state: FakeState) {
  const tables: Record<string, Record<string, any>[]> = {
    integrations: state.integrations,
    orders: state.orders,
    order_items: state.order_items,
    stores: state.stores,
    order_events: state.events,
    intake_logs: state.intake_logs,
  };
  const from = (table: string) => {
    const eqs: Array<[string, unknown]> = [];
    const gtes: Array<[string, unknown]> = [];
    let action: "select" | "upsert" | "update" | "insert" = "select";
    let payload: any = null;
    let single = false;
    let limitN: number | null = null;
    let countExact = false;

    const run = () => {
      if (table === "user_roles") {
        return {
          data: state.role ? (single ? { role: state.role } : [{ role: state.role }]) : null,
          error: null,
        };
      }
      if (table === "integration_secrets") {
        const integrationId = eqs.find(([col]) => col === "integration_id")?.[1];
        const raw = typeof integrationId === "string" ? state.secrets[integrationId] : undefined;
        if (action === "upsert") {
          state.secrets[String(payload.integration_id)] = String(payload.webhook_secret);
          return { data: null, error: null };
        }
        return {
          data: raw !== undefined ? { webhook_secret: raw } : null,
          error: null,
        };
      }
      const rows = tables[table] ?? [];
      const matches = rows.filter(
        (row) =>
          eqs.every(([col, val]) => row[col] === val) &&
          gtes.every(([col, val]) => String(row[col] ?? "") >= String(val)),
      );
      if (action === "upsert") {
        if (table === "integrations") {
          const existing = rows.find(
            (row) => row["store_id"] === payload.store_id && row["type"] === payload.type,
          );
          if (existing) {
            Object.assign(existing, payload);
            return { data: single ? { id: existing["id"] } : null, error: null };
          }
          const row = { ...payload, id: `int-${state.nextId++}` };
          rows.push(row);
          return { data: single ? { id: row.id } : null, error: null };
        }
        return { data: null, error: null };
      }
      if (action === "update") {
        for (const row of matches) Object.assign(row, payload);
        return { data: null, error: null };
      }
      if (action === "insert") {
        const list = Array.isArray(payload) ? payload : [payload];
        const inserted = list.map((item: any) => {
          if (table === "orders") {
            const n = state.nextId++;
            return {
              ...item,
              id: `order-${n}`,
              number: `DZ-${1000 + n}`,
              status: item.status ?? "new",
            };
          }
          return { id: `row-${state.nextId++}`, ...item };
        });
        for (const item of inserted) rows.push(item);
        return { data: single ? inserted[0] : null, error: null };
      }
      if (countExact) return { data: null, count: matches.length, error: null };
      if (single) return { data: matches[0] ?? null, error: null };
      return { data: limitN !== null ? matches.slice(0, limitN) : matches, error: null };
    };

    const builder: any = {
      select(_cols?: unknown, opts?: { count?: string; head?: boolean }) {
        if (opts?.count === "exact") countExact = true;
        return builder;
      },
      eq(col: string, val: unknown) {
        eqs.push([col, val]);
        return builder;
      },
      gte(col: string, val: unknown) {
        gtes.push([col, val]);
        return builder;
      },
      in() {
        return builder;
      },
      order() {
        return builder;
      },
      limit(n: number) {
        limitN = n;
        return builder;
      },
      maybeSingle() {
        single = true;
        return builder;
      },
      single() {
        single = true;
        return builder;
      },
      upsert(data: any) {
        action = "upsert";
        payload = data;
        return builder;
      },
      update(data: any) {
        action = "update";
        payload = data;
        return builder;
      },
      insert(data: any) {
        action = "insert";
        payload = data;
        return builder;
      },
      then(res: any, rej: any) {
        return Promise.resolve().then(run).then(res, rej);
      },
    };
    return builder;
  };
  return {
    auth: {
      getUser: (token: string) =>
        Promise.resolve(
          token
            ? { data: { user: { id: state.userId } }, error: null }
            : { data: { user: null }, error: { message: "invalid token" } },
        ),
    },
    from,
  };
}

type FetchSpec =
  | { body?: unknown; status?: number }
  | ((url: string, init: any) => { body?: unknown; status?: number });

function makeFetch(...specs: FetchSpec[]) {
  const calls: Array<{ url: string; init: any; body: any }> = [];
  let index = 0;
  const fn = async (input: any, init?: any) => {
    calls.push({ url: String(input), init: init ?? {}, body: init?.body });
    const spec = specs[Math.min(index++, specs.length - 1)] ?? { body: { ok: true } };
    const out = typeof spec === "function" ? spec(String(input), init ?? {}) : spec;
    return new Response(JSON.stringify(out.body ?? {}), {
      status: out.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fn as any, calls };
}

function summary(overrides: Partial<OrderSummary> = {}): OrderSummary {
  return {
    id: ORDER_ID,
    number: "1001",
    customer_name: "Amine Benali",
    phone: "0550123456",
    wilaya: "Alger",
    commune: "Alger",
    address: "12 Rue Yacoub",
    product: "T-Shirt x2",
    quantity: 2,
    total: 4500,
    delivery_price: 600,
    status: "delivered",
    source: "manual",
    notes: "",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    payload: {},
    flags: {},
    ...overrides,
  };
}

function orderRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    store_id: STORE_ID,
    number: "1001",
    customer_name: "Amine Benali",
    phone: "0550123456",
    wilaya: "Alger",
    commune: "Alger",
    address: "12 Rue Yacoub",
    total: 4500,
    delivery_price: 600,
    status: "delivered",
    source: "manual",
    notes: "",
    payload: {},
    flags: {},
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("app config helpers", () => {
  it("converts Algerian phone numbers to E.164 digits", () => {
    expect(toE164Digits("0550123456")).toBe("213550123456");
    expect(toE164Digits("+213 550 123 456")).toBe("213550123456");
    expect(toE164Digits("00213550123456")).toBe("213550123456");
    expect(toE164Digits("550123456")).toBe("213550123456");
    expect(toE164Digits("")).toBe("");
  });

  it("merges settings and keeps stored secrets when incoming secrets are blank", () => {
    const merged = mergeAppConfig(
      "meta_pixel",
      { pixel_id: "111", test_event_code: "TEST" },
      { access_token: "stored-token" },
      { pixel_id: "222" },
      { access_token: "   " },
    );
    expect(merged.settings).toEqual({ pixel_id: "222", test_event_code: "TEST" });
    expect(merged.secrets).toEqual({ access_token: "stored-token" });
  });

  it("allows clearing optional secrets only when explicitly sent empty", () => {
    const merged = mergeAppConfig(
      "google_sheets",
      { web_app_url: "https://script.google.com/macros/s/x/exec" },
      { shared_secret: "old" },
      { shared_secret: "" },
      {},
    );
    expect(merged.secrets).toEqual({});
    const kept = mergeAppConfig(
      "zapier",
      { outbound_url: "https://hooks.zapier.com/x" },
      { signing_secret: "keep" },
      {},
      {},
    );
    expect(kept.secrets).toEqual({ signing_secret: "keep" });
  });

  it("validates required fields per app", () => {
    expect(validateAppConfig("telegram", { chat_id: "-100" }, {})).toBe("Bot token is required");
    expect(validateAppConfig("meta_pixel", {}, { access_token: "t" })).toBe("Pixel ID is required");
    expect(validateAppConfig("google_ads", { customer_id: "abc" }, {})).toBe(
      "Customer ID must contain digits only",
    );
    expect(validateAppConfig("google_sheets", { web_app_url: "not-a-url" }, {})).toContain(
      "valid Google Apps Script",
    );
    expect(validateAppConfig("zapier", { outbound_url: "ftp://x" }, {})).toContain("https://");
    expect(validateAppConfig("chargily", {}, {})).toBe("Secret key is required");
    expect(validateAppConfig("telegram", { chat_id: "-100" }, { bot_token: "123:abc" })).toBeNull();
    expect(
      validateAppConfig(
        "google_ads",
        { customer_id: "123-456-7890", conversion_action_id: "987" },
        {
          developer_token: "dev",
          client_id: "cid",
          client_secret: "cs",
          refresh_token: "rt",
        },
      ),
    ).toBeNull();
  });

  it("hashes and verifies HMAC-SHA256 hex signatures", async () => {
    expect(await sha256HexText("hello")).toBe(
      "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
    );
    const sig = await hmacSha256Hex("secret", "body");
    expect(await verifyHmacSha256Hex("secret", "body", sig)).toBe(true);
    expect(await verifyHmacSha256Hex("secret", "body", `sha256=${sig}`)).toBe(true);
    expect(await verifyHmacSha256Hex("secret", "other", sig)).toBe(false);
    expect(await verifyHmacSha256Hex("secret", "body", "")).toBe(false);
  });

  it("builds an order summary from line items", () => {
    const built = buildOrderSummary(orderRow({ payload: { gclid: "g-1" } }), [
      { name: "T-Shirt", quantity: 2, price: 1500 },
      { name: "Cap", quantity: 1, price: 800 },
    ]);
    expect(built.product).toBe("T-Shirt x2، Cap x1");
    expect(built.quantity).toBe(3);
    expect(built.total).toBe(4500);
    expect(extractGclid(built)).toBe("g-1");
  });
});

describe("outbound senders", () => {
  it("sends Meta CAPI Purchase with hashed phone and test code", async () => {
    const { fetch, calls } = makeFetch({ body: { events_received: 1 } });
    const result = await sendMetaPurchase(
      { pixel_id: "123", test_event_code: "TEST1" },
      { access_token: "tok" },
      summary(),
      fetch,
    );
    expect(result.ok).toBe(true);
    expect(calls[0]!.url).toBe("https://graph.facebook.com/v21.0/123/events?access_token=tok");
    const body = JSON.parse(calls[0]!.body);
    expect(body.test_event_code).toBe("TEST1");
    expect(body.data[0].event_name).toBe("Purchase");
    expect(body.data[0].event_id).toBe(`order-${ORDER_ID}`);
    expect(body.data[0].user_data.ph).toEqual([await sha256HexText("213550123456")]);
    expect(body.data[0].custom_data).toMatchObject({
      value: 4500,
      currency: "DZD",
      order_id: "1001",
    });
  });

  it("sends TikTok CompletePayment with Access-Token header", async () => {
    const { fetch, calls } = makeFetch({ body: { code: 0 } });
    const result = await sendTikTokPurchase(
      { pixel_code: "C123" },
      { access_token: "tt-token" },
      summary(),
      fetch,
    );
    expect(result.ok).toBe(true);
    expect(calls[0]!.url).toBe("https://business-api.tiktok.com/open_api/v1.3/event/track/");
    expect(calls[0]!.init.headers["Access-Token"]).toBe("tt-token");
    const body = JSON.parse(calls[0]!.body);
    expect(body.event_source_id).toBe("C123");
    expect(body.data[0].event).toBe("CompletePayment");
    expect(body.data[0].user.phone).toBe(await sha256HexText("+213550123456"));
  });

  it("treats a non-zero TikTok code as a failure", async () => {
    const { fetch } = makeFetch({ body: { code: 40002, message: "Invalid token" } });
    const result = await sendTikTokPurchase(
      { pixel_code: "C123" },
      { access_token: "bad" },
      summary(),
      fetch,
    );
    expect(result.ok).toBe(false);
    expect(result.message).toContain("Invalid token");
  });

  it("sends Snapchat PURCHASE with string value", async () => {
    const { fetch, calls } = makeFetch({ body: { status: "success" } });
    const result = await sendSnapchatPurchase(
      { pixel_id: "pix-1" },
      { access_token: "snap" },
      summary(),
      fetch,
    );
    expect(result.ok).toBe(true);
    expect(calls[0]!.url).toBe("https://tr.snapchat.com/v3/pix-1/events?access_token=snap");
    const body = JSON.parse(calls[0]!.body);
    expect(body.data[0].event_name).toBe("PURCHASE");
    expect(body.data[0].custom_data.value).toBe("4500");
  });

  it("refreshes a Google Ads token and uploads the click conversion", async () => {
    const { fetch, calls } = makeFetch(
      { body: { access_token: "ga-token" } },
      { body: { results: [{}] } },
    );
    const result = await sendGoogleAdsConversion(
      { customer_id: "123-456-7890", conversion_action_id: "987", login_customer_id: "555" },
      {
        developer_token: "dev",
        client_id: "cid",
        client_secret: "cs",
        refresh_token: "rt",
      },
      summary({ payload: { gclid: "click-1" } }),
      fetch,
    );
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.url).toBe("https://oauth2.googleapis.com/token");
    expect(calls[0]!.body).toContain("grant_type=refresh_token");
    expect(calls[1]!.url).toBe(
      "https://googleads.googleapis.com/v17/customers/1234567890/uploadClickConversions",
    );
    expect(calls[1]!.init.headers.Authorization).toBe("Bearer ga-token");
    expect(calls[1]!.init.headers["developer-token"]).toBe("dev");
    expect(calls[1]!.init.headers["login-customer-id"]).toBe("555");
    const body = JSON.parse(calls[1]!.body);
    expect(body.conversions[0]).toMatchObject({
      gclid: "click-1",
      conversionAction: "customers/1234567890/conversionActions/987",
      conversionValue: 4500,
      currencyCode: "DZD",
    });
  });

  it("skips Google Ads conversions for orders without a gclid", async () => {
    const { fetch, calls } = makeFetch({ body: { access_token: "ga-token" } });
    const result = await sendGoogleAdsConversion(
      { customer_id: "123", conversion_action_id: "987" },
      { developer_token: "dev", client_id: "cid", client_secret: "cs", refresh_token: "rt" },
      summary(),
      fetch,
    );
    expect(result).toMatchObject({ ok: false, skipped: true, message: "Order has no gclid" });
    expect(calls).toHaveLength(0);
  });

  it("tests Google Ads credentials using only the OAuth step", async () => {
    const { fetch, calls } = makeFetch({ body: { access_token: "ga-token" } });
    const result = await sendGoogleAdsConversion(
      { customer_id: "123", conversion_action_id: "987" },
      { developer_token: "dev", client_id: "cid", client_secret: "cs", refresh_token: "rt" },
      summary(),
      fetch,
      { test: true },
    );
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(1);
  });

  it("posts rows to the Google Sheets Apps Script endpoint", async () => {
    const { fetch, calls } = makeFetch({ body: { ok: true, count: 1 } });
    const result = await sendSheetsRows(
      { web_app_url: "https://script.google.com/macros/s/x/exec" },
      { shared_secret: "s3" },
      [
        {
          order_number: "1001",
          customer_name: "Amine",
          phone: "0550123456",
          wilaya: "Alger",
          commune: "Alger",
          address: "",
          product: "T-Shirt x2",
          quantity: 2,
          total: 4500,
          delivery_price: 600,
          status: "delivered",
          source: "manual",
          created_at: "2026-01-01T00:00:00.000Z",
          event: "order.created",
        },
      ],
      fetch,
    );
    expect(result.ok).toBe(true);
    const body = JSON.parse(calls[0]!.body);
    expect(body.secret).toBe("s3");
    expect(body.rows).toHaveLength(1);
    expect(body.rows[0].order_number).toBe("1001");
  });

  it("fails Google Sheets when the script returns ok:false", async () => {
    const { fetch } = makeFetch({ body: { ok: false, error: "unauthorized" } });
    const result = await sendSheetsRows(
      { web_app_url: "https://script.google.com/macros/s/x/exec" },
      {},
      [],
      fetch,
    );
    expect(result.ok).toBe(false);
    expect(result.message).toContain("unauthorized");
  });

  it("posts Zapier webhooks with event and HMAC signature headers", async () => {
    const { fetch, calls } = makeFetch({ body: { ok: true } });
    const result = await sendZapierWebhook(
      { outbound_url: "https://hooks.zapier.com/hooks/catch/1/abc" },
      { signing_secret: "zap-secret" },
      { event: "order.created", order: { number: "1001" } },
      fetch,
    );
    expect(result.ok).toBe(true);
    expect(calls[0]!.init.headers["X-CODYOU-Event"]).toBe("order.created");
    const expected = `sha256=${await hmacSha256Hex("zap-secret", calls[0]!.body)}`;
    expect(calls[0]!.init.headers["X-CODYOU-Signature"]).toBe(expected);
    const body = JSON.parse(calls[0]!.body);
    expect(body.order.number).toBe("1001");
    expect(typeof body.sent_at).toBe("string");
  });

  it("sends Telegram messages and flags missing config as skipped", async () => {
    const { fetch, calls } = makeFetch({ body: { ok: true, result: {} } });
    const sent = await sendTelegramMessage(
      { chat_id: "-1001" },
      { bot_token: "123:abc" },
      "hello",
      fetch,
    );
    expect(sent.ok).toBe(true);
    expect(calls[0]!.url).toBe("https://api.telegram.org/bot123:abc/sendMessage");
    expect(JSON.parse(calls[0]!.body)).toMatchObject({ chat_id: "-1001", text: "hello" });

    const missing = await sendTelegramMessage({}, {}, "hello", fetch);
    expect(missing).toMatchObject({ ok: false, skipped: true });
  });

  it("sends WhatsApp text or template messages with converted phone numbers", async () => {
    const { fetch, calls } = makeFetch({ body: { messages: [{ id: "wamid" }] } });
    const text = await sendWhatsAppMessage(
      { phone_number_id: "PN1" },
      { access_token: "wa-token" },
      { to: "0550123456", kind: "confirmation", summary: summary(), storeName: "Test Store" },
      fetch,
    );
    expect(text.ok).toBe(true);
    expect(calls[0]!.url).toBe("https://graph.facebook.com/v21.0/PN1/messages");
    expect(calls[0]!.init.headers.Authorization).toBe("Bearer wa-token");
    const textBody = JSON.parse(calls[0]!.body);
    expect(textBody.type).toBe("text");
    expect(textBody.to).toBe("213550123456");
    expect(textBody.text.body).toContain("Test Store");

    const tpl = await sendWhatsAppMessage(
      { phone_number_id: "PN1", template_name: "order_confirmation", template_lang: "ar" },
      { access_token: "wa-token" },
      { to: "0550123456", kind: "confirmation", summary: summary(), storeName: "Test Store" },
      fetch,
    );
    expect(tpl.ok).toBe(true);
    const tplBody = JSON.parse(calls[1]!.body);
    expect(tplBody.type).toBe("template");
    expect(tplBody.template.name).toBe("order_confirmation");
    expect(tplBody.template.components[0].parameters).toHaveLength(4);
  });

  it("builds Chargily checkout payloads and validates keys", async () => {
    expect(chargilyBaseUrl("test_sk_1")).toBe("https://pay.chargily.net/test/api/v2");
    expect(chargilyBaseUrl("sk_live_1")).toBe("https://pay.chargily.net/api/v2");

    const { fetch, calls } = makeFetch({
      body: { id: "ch_1", checkout_url: "https://pay.chargily.net/test/checkout/ch_1" },
    });
    const tested = await testChargilyConnection({ secret_key: "test_sk_1" }, fetch);
    expect(tested.ok).toBe(true);
    expect(calls[0]!.url).toBe("https://pay.chargily.net/test/api/v2/checkouts?page=1");

    const created = await createChargilyCheckout(
      { success_url: "https://shop.test/thanks" },
      { secret_key: "test_sk_1" },
      { id: ORDER_ID, number: "1001", total: 4500.4 },
      "https://project.supabase.co/functions/v1/ingest-order?provider=chargily",
      fetch,
    );
    expect(created).toMatchObject({
      ok: true,
      checkoutUrl: "https://pay.chargily.net/test/checkout/ch_1",
      checkoutId: "ch_1",
    });
    const body = JSON.parse(calls[1]!.body);
    expect(body).toMatchObject({
      amount: 4500,
      currency: "dzd",
      success_url: "https://shop.test/thanks",
      failure_url: "https://shop.test/thanks",
      description: "Order #1001",
      locale: "ar",
      webhook_endpoint: "https://project.supabase.co/functions/v1/ingest-order?provider=chargily",
    });
  });
});

describe("dispatch routing", () => {
  it("only sends conversion events when an order is delivered", async () => {
    const conversionApps = ["meta_pixel", "tiktok", "snapchat", "google_ads"] as const;
    for (const app of conversionApps) {
      const { fetch, calls } = makeFetch({ body: { ok: true, access_token: "x", code: 0 } });
      const settings = {
        meta_pixel: { pixel_id: "1" },
        tiktok: { pixel_code: "C1" },
        snapchat: { pixel_id: "1" },
        google_ads: { customer_id: "123", conversion_action_id: "4" },
      }[app];
      const secrets = {
        meta_pixel: { access_token: "t" },
        tiktok: { access_token: "t" },
        snapchat: { access_token: "t" },
        google_ads: {
          developer_token: "d",
          client_id: "c",
          client_secret: "s",
          refresh_token: "r",
        },
      }[app];
      const shipped = summary({ status: "shipped", payload: { gclid: "g-1" } });
      const input = {
        event: "order.status_changed",
        effectiveStatus: "shipped",
        summary: shipped,
        storeId: STORE_ID,
        storeName: "Test Store",
      };
      expect(await dispatchToApp(app, settings, secrets, input, fetch)).toBeNull();
      expect(calls).toHaveLength(0);
      const delivered = await dispatchToApp(
        app,
        settings,
        secrets,
        { ...input, effectiveStatus: "delivered" },
        fetch,
      );
      expect(delivered?.ok).toBe(true);
    }
  });

  it("routes Telegram, WhatsApp, Zapier and Sheets events", async () => {
    const okFetch = () => makeFetch({ body: { ok: true, id: "x" } });
    const base = {
      effectiveStatus: "new",
      summary: summary({ status: "new" }),
      storeId: STORE_ID,
      storeName: "Test Store",
    };

    let m = okFetch();
    expect(
      await dispatchToApp(
        "telegram",
        { chat_id: "-100" },
        { bot_token: "123:abc" },
        { ...base, event: "order.created" },
        m.fetch,
      ),
    ).toMatchObject({ ok: true });
    expect(JSON.parse(m.calls[0]!.body).text).toContain("طلب جديد");

    m = okFetch();
    expect(
      await dispatchToApp(
        "telegram",
        { chat_id: "-100" },
        { bot_token: "123:abc" },
        { ...base, event: "order.updated" },
        m.fetch,
      ),
    ).toBeNull();

    m = okFetch();
    expect(
      await dispatchToApp(
        "whatsapp",
        { phone_number_id: "PN1" },
        { access_token: "t" },
        {
          ...base,
          event: "order.status_changed",
          effectiveStatus: "shipped",
          summary: summary({ status: "shipped" }),
        },
        m.fetch,
      ),
    ).toMatchObject({ ok: true });
    expect(JSON.parse(m.calls[0]!.body).text.body).toContain("قيد التوصيل");

    m = okFetch();
    expect(
      await dispatchToApp(
        "zapier",
        { outbound_url: "https://hooks.zapier.com/x" },
        {},
        { ...base, event: "order.updated" },
        m.fetch,
      ),
    ).toMatchObject({ ok: true });
    expect(m.calls[0]!.init.headers["X-CODYOU-Event"]).toBe("order.updated");

    m = okFetch();
    expect(
      await dispatchToApp(
        "google_sheets",
        { web_app_url: "https://script.google.com/macros/s/x/exec" },
        {},
        { ...base, event: "order.created" },
        m.fetch,
      ),
    ).toMatchObject({ ok: true });
    expect(JSON.parse(m.calls[0]!.body).rows[0].event).toBe("order.created");

    m = okFetch();
    expect(
      await dispatchToApp("chargily", {}, {}, { ...base, event: "order.created" }, m.fetch),
    ).toBeNull();
    expect(m.calls).toHaveLength(0);
  });

  it("dispatches active integrations for an order event and skips paused ones", async () => {
    const state = createState({
      integrations: [
        {
          id: "int-tg",
          store_id: STORE_ID,
          type: "telegram",
          status: "active",
          settings: { chat_id: "-1001" },
        },
        {
          id: "int-meta",
          store_id: STORE_ID,
          type: "meta_pixel",
          status: "paused",
          settings: { pixel_id: "1" },
        },
      ],
      secrets: { "int-tg": JSON.stringify({ bot_token: "123:abc" }) },
      orders: [orderRow({ status: "new" })],
      order_items: [
        {
          id: "it1",
          order_id: ORDER_ID,
          store_id: STORE_ID,
          name: "T-Shirt",
          quantity: 2,
          price: 1500,
        },
      ],
    });
    const { fetch, calls } = makeFetch({ body: { ok: true, result: {} } });
    const result = await dispatchOrderEvent(
      createAdmin(state),
      STORE_ID,
      { event: "order.created", orderId: ORDER_ID },
      fetch,
    );
    expect(result).toEqual({ ok: true, results: [{ app: "telegram", ok: true, message: "Sent" }] });
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]!.body).text).toContain("#1001");
    expect(JSON.parse(calls[0]!.body).text).toContain("T-Shirt x2");
  });

  it("returns no results when the store has no active app integrations", async () => {
    const state = createState({ orders: [orderRow()] });
    const { fetch, calls } = makeFetch({ body: {} });
    const result = await dispatchOrderEvent(
      createAdmin(state),
      STORE_ID,
      { event: "order.created", orderId: ORDER_ID },
      fetch,
    );
    expect(result).toEqual({ ok: true, results: [] });
    expect(calls).toHaveLength(0);
  });
});

describe("config persistence and sync", () => {
  it("saves settings, secret fields marker and encrypted-in-db secrets", async () => {
    const state = createState();
    const admin = createAdmin(state);
    const saved = await saveIntegrationConfig(
      admin,
      STORE_ID,
      "meta_pixel",
      { pixel_id: "123456789", test_event_code: "" },
      { access_token: "tok-1" },
    );
    expect(saved).toEqual({
      ok: true,
      status: "active",
      settings: { pixel_id: "123456789", _secret_fields: "access_token" },
    });
    expect(state.integrations[0]).toMatchObject({
      store_id: STORE_ID,
      type: "meta_pixel",
      status: "active",
      settings: { pixel_id: "123456789", _secret_fields: "access_token" },
    });
    expect(JSON.parse(state.secrets[state.integrations[0]!["id"]!]!)).toEqual({
      access_token: "tok-1",
    });
  });

  it("rejects invalid configs without writing", async () => {
    const state = createState();
    const saved = await saveIntegrationConfig(
      createAdmin(state),
      STORE_ID,
      "telegram",
      { chat_id: "" },
      {},
    );
    expect(saved).toEqual({ ok: false, error: "Chat ID is required" });
    expect(state.integrations).toHaveLength(0);
  });

  it("updates settings while keeping a previously stored secret", async () => {
    const state = createState({
      integrations: [
        {
          id: "int-meta",
          store_id: STORE_ID,
          type: "meta_pixel",
          status: "active",
          settings: { pixel_id: "111", _secret_fields: "access_token" },
        },
      ],
      secrets: { "int-meta": JSON.stringify({ access_token: "old-token" }) },
    });
    const saved = await saveIntegrationConfig(
      createAdmin(state),
      STORE_ID,
      "meta_pixel",
      { pixel_id: "222" },
      { access_token: "" },
    );
    expect(saved.ok).toBe(true);
    expect((saved as { settings: Record<string, string> }).settings).toEqual({
      pixel_id: "222",
      _secret_fields: "access_token",
    });
    expect(JSON.parse(state.secrets["int-meta"]!)).toEqual({ access_token: "old-token" });
  });

  it("syncs orders to Google Sheets and records the sync timestamp", async () => {
    const state = createState({
      integrations: [
        {
          id: "int-sheets",
          store_id: STORE_ID,
          type: "google_sheets",
          status: "active",
          settings: {
            web_app_url: "https://script.google.com/macros/s/x/exec",
            _secret_fields: "shared_secret",
          },
        },
      ],
      secrets: { "int-sheets": JSON.stringify({ shared_secret: "s1" }) },
      orders: [
        orderRow({ id: ORDER_ID, number: "1001" }),
        orderRow({ id: "order-2", number: "1002", status: "new" }),
      ],
    });
    const { fetch, calls } = makeFetch({ body: { ok: true, count: 2 } });
    const result = await syncApp(
      createAdmin(state),
      STORE_ID,
      "google_sheets",
      { web_app_url: "https://script.google.com/macros/s/x/exec" },
      { shared_secret: "s1" },
      fetch,
    );
    expect(result).toMatchObject({
      ok: true,
      count: 2,
      message: "Synced 2 order(s) to Google Sheets",
    });
    expect(JSON.parse(calls[0]!.body).rows).toHaveLength(2);
    expect(state.integrations[0]!["settings"].last_sync_count).toBe("2");
    expect(typeof state.integrations[0]!["settings"].last_sync_at).toBe("string");
  });

  it("syncs only delivered orders that have no conversion marker", async () => {
    const state = createState({
      orders: [
        orderRow({ id: ORDER_ID, number: "1001" }),
        orderRow({
          id: "order-2",
          number: "1002",
          payload: { _integrations: { meta_pixel: { sent_at: "2026-01-01T00:00:00.000Z" } } },
        }),
        orderRow({ id: "order-3", number: "1003", status: "shipped" }),
      ],
    });
    const { fetch, calls } = makeFetch({ body: { events_received: 1 } });
    const result = await syncApp(
      createAdmin(state),
      STORE_ID,
      "meta_pixel",
      { pixel_id: "123" },
      { access_token: "tok" },
      fetch,
    );
    expect(result).toMatchObject({ ok: true, count: 1, failed: 0 });
    expect(result.message).toBe("Sent 1 · skipped 0 · failed 0");
    expect(calls).toHaveLength(1);
    expect(state.orders[0]!["payload"]._integrations.meta_pixel.sent_at).toBeTruthy();
    expect(state.orders[1]!["payload"]._integrations.meta_pixel.event_id).toBeUndefined();
  });

  it("reports unsupported apps for sync", async () => {
    const { fetch } = makeFetch({ body: {} });
    const result = await syncApp(createAdmin(createState()), STORE_ID, "whatsapp", {}, {}, fetch);
    expect(result).toEqual({ ok: false, message: "Sync is not supported for this app" });
  });
});

const HUB_URL = "https://project.supabase.co/functions/v1/integration-hub";

function hubRequest(body: unknown, token: string | null = "test-token"): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return new Request(HUB_URL, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function readJson(res: Response): Promise<any> {
  return res.json();
}

describe("integration-hub handler", () => {
  it("rejects malformed requests before touching store data", async () => {
    const state = createState();
    const admin = createAdmin(state);
    const preflight = await handleIntegrationHub(
      new Request(HUB_URL, { method: "OPTIONS" }),
      admin,
    );
    expect(preflight.status).toBe(204);
    const get = await handleIntegrationHub(new Request(HUB_URL, { method: "GET" }), admin);
    expect(get.status).toBe(405);
    const badJson = await handleIntegrationHub(hubRequest("{not json"), admin);
    expect(badJson.status).toBe(400);
    expect(await readJson(badJson)).toEqual({ error: "Invalid JSON body" });
    const unknownApp = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "nope", action: "save" }),
      admin,
    );
    expect(unknownApp.status).toBe(400);
    expect(await readJson(unknownApp)).toEqual({ error: "Unknown app" });
    const missingToken = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "telegram", action: "save" }, null),
      admin,
    );
    expect(missingToken.status).toBe(401);
    const badStore = await handleIntegrationHub(
      hubRequest({ store_id: "store-1", app: "telegram", action: "save" }),
      admin,
    );
    expect(badStore.status).toBe(400);
    expect(state.integrations).toHaveLength(0);
  });

  it("saves config for owners and blocks agents from managing integrations", async () => {
    const state = createState();
    const admin = createAdmin(state);
    const saved = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        app: "telegram",
        action: "save",
        settings: { chat_id: "-100555" },
        secrets: { bot_token: "123:abc" },
      }),
      admin,
    );
    expect(saved.status).toBe(200);
    expect(await readJson(saved)).toEqual({
      ok: true,
      status: "active",
      settings: { chat_id: "-100555", _secret_fields: "bot_token" },
    });
    expect(state.integrations[0]).toMatchObject({ type: "telegram", status: "active" });

    const invalid = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        app: "zapier",
        action: "save",
        settings: { outbound_url: "ftp://x" },
      }),
      admin,
    );
    expect(invalid.status).toBe(400);
    expect(await readJson(invalid)).toEqual({
      error: "Outbound webhook URL must start with https://",
    });

    const agentState = createState({ role: "agent" });
    agentState.userId = "user-2";
    const forbidden = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "telegram", action: "disconnect" }),
      createAdmin(agentState),
    );
    expect(forbidden.status).toBe(403);
  });

  it("tests connections by merging submitted values with stored secrets", async () => {
    const state = createState();
    const { fetch, calls } = makeFetch({ body: { ok: true, result: {} } });
    const res = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        app: "telegram",
        action: "test",
        settings: { chat_id: "-100999" },
        secrets: { bot_token: "123:secret" },
      }),
      createAdmin(state),
      fetch,
    );
    expect(res.status).toBe(200);
    expect(await readJson(res)).toEqual({ ok: true, message: "Sent", skipped: false });
    expect(calls[0]!.url).toBe("https://api.telegram.org/bot123:secret/sendMessage");
    expect(JSON.parse(calls[0]!.body)).toMatchObject({ chat_id: "-100999" });
  });

  it("disconnects an active integration and refuses to sync inactive ones", async () => {
    const state = createState({
      integrations: [
        {
          id: "int-tg",
          store_id: STORE_ID,
          type: "telegram",
          status: "active",
          settings: { chat_id: "-1", _secret_fields: "bot_token" },
        },
      ],
      secrets: { "int-tg": JSON.stringify({ bot_token: "1:a" }) },
    });
    const admin = createAdmin(state);
    const disconnected = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "telegram", action: "disconnect" }),
      admin,
    );
    expect(disconnected.status).toBe(200);
    expect(await readJson(disconnected)).toEqual({ ok: true, status: "paused" });
    expect(state.integrations[0]!["status"]).toBe("paused");

    const inactiveSync = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "google_sheets", action: "sync" }),
      admin,
    );
    expect(inactiveSync.status).toBe(400);
    expect(await readJson(inactiveSync)).toEqual({ error: "Activate the integration first" });
  });

  it("syncs an active Google Sheets integration through the hub", async () => {
    const state = createState({
      integrations: [
        {
          id: "int-sheets",
          store_id: STORE_ID,
          type: "google_sheets",
          status: "active",
          settings: {
            web_app_url: "https://script.google.com/macros/s/x/exec",
            _secret_fields: "shared_secret",
          },
        },
      ],
      secrets: { "int-sheets": JSON.stringify({ shared_secret: "s1" }) },
      orders: [orderRow()],
    });
    const { fetch, calls } = makeFetch({ body: { ok: true, count: 1 } });
    const res = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "google_sheets", action: "sync" }),
      createAdmin(state),
      fetch,
    );
    expect(res.status).toBe(200);
    expect(await readJson(res)).toMatchObject({
      ok: true,
      count: 1,
      message: "Synced 1 order(s) to Google Sheets",
    });
    expect(JSON.parse(calls[0]!.body).secret).toBe("s1");
    expect(state.integrations[0]!["settings"].last_sync_count).toBe("1");
  });

  it("creates a Chargily checkout with the public webhook URL and records it", async () => {
    const state = createState({
      integrations: [
        {
          id: "int-ch",
          store_id: STORE_ID,
          type: "chargily",
          status: "active",
          settings: { success_url: "https://shop.test/thanks", _secret_fields: "secret_key" },
        },
      ],
      secrets: { "int-ch": JSON.stringify({ secret_key: "test_sk_live" }) },
      orders: [orderRow({ status: "new", payload: {}, flags: {} })],
    });
    const admin = createAdmin(state);
    const { fetch, calls } = makeFetch({
      body: { id: "ch_9", checkout_url: "https://pay.chargily.net/test/checkout/ch_9" },
    });
    const res = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        app: "chargily",
        action: "create_checkout",
        order_id: ORDER_ID,
      }),
      admin,
      fetch,
    );
    expect(res.status).toBe(200);
    expect(await readJson(res)).toEqual({
      ok: true,
      checkout_url: "https://pay.chargily.net/test/checkout/ch_9",
      checkout_id: "ch_9",
    });
    expect(calls[0]!.url).toBe("https://pay.chargily.net/test/api/v2/checkouts");
    const sent = JSON.parse(calls[0]!.body);
    expect(sent.amount).toBe(4500);
    expect(sent.description).toBe("Order #1001");
    expect(sent.webhook_endpoint).toBe(
      `https://project.supabase.co/functions/v1/ingest-order?provider=chargily&store=${STORE_ID}&order=${ORDER_ID}`,
    );
    expect(state.orders[0]!["payload"].chargily_checkout.checkout_url).toBe(
      "https://pay.chargily.net/test/checkout/ch_9",
    );
    expect(state.events[0]).toMatchObject({
      type: "payment",
      note: "Chargily checkout link created",
      order_id: ORDER_ID,
    });

    const noOrder = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "chargily", action: "create_checkout" }),
      admin,
      fetch,
    );
    expect(noOrder.status).toBe(400);
    expect(await readJson(noOrder)).toEqual({ error: "Choose an order first" });

    const wrongApp = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        app: "telegram",
        action: "create_checkout",
        order_id: ORDER_ID,
      }),
      admin,
      fetch,
    );
    expect(wrongApp.status).toBe(400);
    expect(await readJson(wrongApp)).toEqual({ error: "Unknown action" });

    const bogus = await handleIntegrationHub(
      hubRequest({ store_id: STORE_ID, app: "telegram", action: "bogus" }),
      admin,
    );
    expect(bogus.status).toBe(400);
    expect(await readJson(bogus)).toEqual({ error: "Unknown action" });
  });

  it("dispatches order events for any store member and validates the payload", async () => {
    const agentState = createState({ role: "agent" });
    agentState.userId = "user-2";
    const { fetch } = makeFetch({ body: { ok: true, result: {} } });
    const ok = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        action: "order-event",
        event: "order.created",
        order_id: ORDER_ID,
      }),
      createAdmin(agentState),
      fetch,
    );
    expect(ok.status).toBe(200);
    expect(await readJson(ok)).toEqual({ ok: true, results: [] });

    const bad = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        action: "order-event",
        event: "order.deleted",
        order_id: ORDER_ID,
      }),
      createAdmin(agentState),
    );
    expect(bad.status).toBe(400);
    expect(await readJson(bad)).toEqual({ error: "Invalid event payload" });

    const strangerState = createState();
    strangerState.userId = "user-2";
    const stranger = await handleIntegrationHub(
      hubRequest({
        store_id: STORE_ID,
        action: "order-event",
        event: "order.created",
        order_id: ORDER_ID,
      }),
      createAdmin(strangerState),
    );
    expect(stranger.status).toBe(403);
  });
});

describe("Chargily webhook", () => {
  const SECRET = "sk_test_secret";

  const webhookUrl = ({
    store = STORE_ID,
    order = "",
  }: { store?: string; order?: string } = {}) => {
    const query = new URLSearchParams({ provider: "chargily", store });
    if (order) query.set("order", order);
    return `https://project.supabase.co/functions/v1/ingest-order?${query.toString()}`;
  };

  const webhookRequest = (
    rawBody: string,
    opts: { store?: string; order?: string; signature?: string } = {},
  ) => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (opts.signature !== undefined) headers["signature"] = opts.signature;
    return new Request(webhookUrl(opts), { method: "POST", headers, body: rawBody });
  };

  const chargilyState = (overrides: Partial<FakeState> = {}) =>
    createState({
      integrations: [
        { id: "int-ch", store_id: STORE_ID, type: "chargily", status: "active", settings: {} },
      ],
      secrets: { "int-ch": JSON.stringify({ secret_key: SECRET }) },
      orders: [orderRow({ status: "new", flags: {}, payload: {} })],
      ...overrides,
    });

  it("enforces method, store, activation and secret configuration", async () => {
    const admin = createAdmin(createState());
    const get = await handleChargilyWebhook(new Request(webhookUrl(), { method: "GET" }), admin);
    expect(get.status).toBe(405);
    const preflight = await handleChargilyWebhook(
      new Request(webhookUrl(), { method: "OPTIONS" }),
      admin,
    );
    expect(preflight.status).toBe(204);
    const noStore = await handleChargilyWebhook(webhookRequest("{}", { store: "" }), admin);
    expect(noStore.status).toBe(400);
    expect(await readJson(noStore)).toEqual({ error: "Missing store param" });
    const inactive = await handleChargilyWebhook(webhookRequest("{}"), admin);
    expect(inactive.status).toBe(403);
    expect(await readJson(inactive)).toEqual({ error: "Integration inactive" });

    const noSecret = createState({
      integrations: [
        { id: "int-ch", store_id: STORE_ID, type: "chargily", status: "active", settings: {} },
      ],
    });
    const missingSecret = await handleChargilyWebhook(webhookRequest("{}"), createAdmin(noSecret));
    expect(missingSecret.status).toBe(403);
    expect(await readJson(missingSecret)).toEqual({ error: "Missing secret" });
  });

  it("verifies the HMAC signature and logs auth failures", async () => {
    const state = chargilyState();
    const admin = createAdmin(state);
    const raw = JSON.stringify({
      type: "checkout.paid",
      data: { id: "chk_1", amount: 4500, status: "paid" },
    });
    const missing = await handleChargilyWebhook(webhookRequest(raw, { order: ORDER_ID }), admin);
    expect(missing.status).toBe(401);
    expect(await readJson(missing)).toEqual({ error: "Missing signature" });
    const invalid = await handleChargilyWebhook(
      webhookRequest(raw, { order: ORDER_ID, signature: "deadbeef" }),
      admin,
    );
    expect(invalid.status).toBe(401);
    expect(await readJson(invalid)).toEqual({ error: "Invalid signature" });
    expect(state.orders[0]!["flags"]["paid"]).toBeUndefined();
    expect(state.intake_logs.length).toBeGreaterThanOrEqual(1);
  });

  it("marks an order as paid and is idempotent on duplicate deliveries", async () => {
    const state = chargilyState();
    const admin = createAdmin(state);
    const raw = JSON.stringify({
      type: "checkout.paid",
      data: { id: "chk_1", amount: 4500, status: "paid", metadata: [] },
    });
    const signature = await hmacSha256Hex(SECRET, raw);
    const first = await handleChargilyWebhook(
      webhookRequest(raw, { order: ORDER_ID, signature }),
      admin,
    );
    expect(first.status).toBe(200);
    expect(await readJson(first)).toEqual({ ok: true, status: "paid" });
    const order = state.orders[0]!;
    expect(order["flags"]).toEqual({ paid: true });
    expect(order["payload"].payment).toMatchObject({
      provider: "chargily",
      status: "paid",
      checkout_id: "chk_1",
      amount: 4500,
    });
    expect(state.events).toHaveLength(1);
    expect(state.events[0]).toMatchObject({
      order_id: ORDER_ID,
      type: "payment",
      note: "Chargily paid · chk_1 · 4500 DZD",
      to_status: "new",
    });
    expect(state.intake_logs[state.intake_logs.length - 1]).toMatchObject({
      source: "chargily",
      status: "accepted",
      order_id: ORDER_ID,
    });

    const again = await handleChargilyWebhook(
      webhookRequest(raw, { order: ORDER_ID, signature }),
      admin,
    );
    expect(await readJson(again)).toEqual({ ok: true, duplicate: true });
    expect(state.events).toHaveLength(1);
  });

  it("resolves the order from metadata and records failed/canceled payments", async () => {
    const state = chargilyState();
    const admin = createAdmin(state);
    const failedRaw = JSON.stringify({
      type: "checkout.failed",
      data: {
        id: "chk_2",
        amount: 4500,
        status: "failed",
        metadata: [{ key: "order_id", value: ORDER_ID }],
      },
    });
    const failed = await handleChargilyWebhook(
      webhookRequest(failedRaw, { signature: await hmacSha256Hex(SECRET, failedRaw) }),
      admin,
    );
    expect(await readJson(failed)).toEqual({ ok: true, status: "failed" });
    expect(state.orders[0]!["payload"].payment).toMatchObject({
      status: "failed",
      checkout_id: "chk_2",
    });
    expect(state.orders[0]!["flags"]).toEqual({});

    const canceledRaw = JSON.stringify({
      type: "checkout.canceled",
      data: { id: "chk_3", amount: 4500, status: "canceled", metadata: { order_id: ORDER_ID } },
    });
    const canceled = await handleChargilyWebhook(
      webhookRequest(canceledRaw, { signature: await hmacSha256Hex(SECRET, canceledRaw) }),
      admin,
    );
    expect(await readJson(canceled)).toEqual({ ok: true, status: "canceled" });
    expect(state.orders[0]!["payload"].payment).toMatchObject({
      status: "canceled",
      checkout_id: "chk_3",
    });
    expect(state.orders[0]!["flags"]).toEqual({});
    expect(state.events).toHaveLength(2);
  });

  it("ignores unrelated event types and unparseable payloads", async () => {
    const state = chargilyState();
    const admin = createAdmin(state);
    const ignoreRaw = JSON.stringify({ type: "checkout.created", data: { id: "chk_4" } });
    const ignored = await handleChargilyWebhook(
      webhookRequest(ignoreRaw, { signature: await hmacSha256Hex(SECRET, ignoreRaw) }),
      admin,
    );
    expect(await readJson(ignored)).toEqual({ ok: true, ignored: "checkout.created" });
    expect(state.orders[0]!["payload"]).toEqual({});

    const badRaw = "not-json";
    const bad = await handleChargilyWebhook(
      webhookRequest(badRaw, {
        order: ORDER_ID,
        signature: await hmacSha256Hex(SECRET, badRaw),
      }),
      admin,
    );
    expect(bad.status).toBe(400);
    expect(await readJson(bad)).toEqual({ error: "Invalid JSON" });
    expect(state.intake_logs[state.intake_logs.length - 1]).toMatchObject({
      status: "rejected",
      error: "Invalid JSON",
    });
  });

  it("ignores events without a matching order", async () => {
    const state = chargilyState();
    const admin = createAdmin(state);
    const raw = JSON.stringify({
      type: "checkout.paid",
      data: { id: "chk_5", amount: 4500, metadata: [] },
    });
    const signature = await hmacSha256Hex(SECRET, raw);
    const noOrder = await handleChargilyWebhook(webhookRequest(raw, { signature }), admin);
    expect(await readJson(noOrder)).toEqual({ ok: true, ignored: "missing_order" });
    expect(state.intake_logs[state.intake_logs.length - 1]).toMatchObject({
      status: "rejected",
      error: "Missing order id",
    });

    const missingOrder = await handleChargilyWebhook(
      webhookRequest(raw, { order: "33333333-3333-4333-8333-333333333333", signature }),
      admin,
    );
    expect(await readJson(missingOrder)).toEqual({ ok: true, ignored: "order_not_found" });
    expect(state.intake_logs[state.intake_logs.length - 1]).toMatchObject({
      status: "rejected",
      error: "Order not found",
    });
    expect(state.orders[0]!["flags"]).toEqual({});
  });
});

describe("server-side order intake notifications", () => {
  it("dispatches order.created when createOrder inserts a new order", async () => {
    const { createOrder } = await import("../../supabase/functions/_shared/helpers.ts");
    const state = createState({
      integrations: [
        {
          id: "int-tg",
          store_id: STORE_ID,
          type: "telegram",
          status: "active",
          settings: { chat_id: "-1001" },
        },
      ],
      secrets: { "int-tg": JSON.stringify({ bot_token: "123:abc" }) },
    });
    const admin = createAdmin(state);
    const { fetch, calls } = makeFetch({ body: { ok: true, result: {} } });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetch as unknown as typeof globalThis.fetch;
    try {
      const result = await createOrder(
        admin,
        STORE_ID,
        {
          customer_name: "Amine Benali",
          phone: "0550123456",
          wilaya: "Alger",
          delivery_type: "home",
          delivery_price: 600,
          total: 4500,
          items: [{ name: "T-Shirt", quantity: 2, price: 1500 }],
        },
        "api",
        null,
        {},
      );
      expect(result.duplicate).toBe(false);
      expect(calls).toHaveLength(1);
      expect(calls[0]!.url).toBe("https://api.telegram.org/bot123:abc/sendMessage");
      const sent = JSON.parse(calls[0]!.body);
      expect(sent.text).toContain("طلب جديد");
      expect(sent.text).toContain("T-Shirt x2");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
