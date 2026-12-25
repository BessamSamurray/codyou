// dzship aggregator adapter (https://freeship.dzbuild.com) — one HTTP API for
// many Algerian couriers. Every endpoint/field below comes from
// docs/carriers/dzship.md (sourced from the official dzship docs).
// Credentials are the merchant's own courier credentials, sent per-request
// and never stored by dzship; here they live in carrier_credentials.
import { matchWilaya, normalizePhone, WILAYAS } from "../helpers.ts";
import { CARRIER_MESSAGES, type CarrierMessageKey } from "./messages.ts";
import { carrierFetch, parseJson, CarrierHttpError } from "./http.ts";
import type {
  CarrierAdapter,
  CarrierHub,
  CarrierKey,
  CarrierRequestContext,
  CarrierTerritory,
  CreateParcelInput,
  ParcelSnapshot,
  StatusMapping,
  WebhookEvent,
  WebhookSetup,
} from "./types.ts";

const DEFAULT_BASE_URL = "https://freeship.dzbuild.com";

export interface DzshipCourierConfig {
  key: CarrierKey;
  displayName: string;
  /** dzship `courier` key sent in every request body. */
  courier: string;
  /** Credential field names this courier requires. */
  credentialFields: readonly string[];
  /** Osen: codAmount must be a multiple of 10 DZD. */
  roundCodTo10?: boolean;
  /** Terminal: label is fetched with courierReference (TD-...) not the order id. */
  labelUsesReference?: boolean;
}

function fail(key: CarrierMessageKey, status = 0): never {
  throw new CarrierHttpError(status, key);
}

function baseUrl(ctx: CarrierRequestContext): string {
  const raw = ctx.settings?.["baseUrl"];
  const value = typeof raw === "string" && raw.trim() ? raw.trim() : DEFAULT_BASE_URL;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail("invalidInput");
  }
  if (url!.protocol !== "https:" || url!.username || url!.password) fail("invalidInput");
  return url!.toString().replace(/\/$/, "");
}

function readCredentials(
  ctx: CarrierRequestContext,
  fields: readonly string[],
): Record<string, string> {
  const credentials = ctx.credentials ?? {};
  const out: Record<string, string> = {};
  for (const field of fields) {
    const v = credentials[field];
    if (typeof v !== "string" || !v.trim()) fail("invalidApiKey");
    out[field] = v.trim();
  }
  return out;
}

function ensureDzshipOk(response: Response): void {
  if (response.ok) return;
  if (response.status === 401 || response.status === 403 || response.status === 424) {
    // 424 COURIER_ERROR covers rejected tokens/unknown communes/duplicates.
    // Messages never echo dzship's raw error text (by design upstream).
    if (response.status === 424) fail("invalidInput", response.status);
    fail("authFailed", response.status);
  }
  if (response.status === 404) fail("notFound", response.status);
  if (response.status === 429) fail("rateLimit", response.status);
  if (response.status === 400 || response.status === 422) {
    fail("invalidInput", response.status);
  }
  fail("server", response.status);
}

async function requestJson<T>(
  ctx: CarrierRequestContext,
  config: DzshipCourierConfig,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const init: RequestInit = { method, headers: { accept: "application/json" } };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = {
      ...(init.headers as Record<string, string>),
      "content-type": "application/json",
    };
  }
  const response = await carrierFetch(`${baseUrl(ctx)}${path}`, {}, init, ctx.fetchImpl);
  ensureDzshipOk(response);
  return parseJson<T>(response);
}

function credentialsBody(ctx: CarrierRequestContext, config: DzshipCourierConfig) {
  return { courier: config.courier, credentials: readCredentials(ctx, config.credentialFields) };
}

function normalizePhoneForDzship(raw: string | null | undefined): string {
  const local = normalizePhone(String(raw ?? ""));
  if (local) return local;
  const trimmed = String(raw ?? "").replace(/[\s().-]/g, "");
  if (/^\+213[567]\d{8}$/.test(trimmed)) return `0${trimmed.slice(4)}`;
  fail("invalidInput");
}

function productDescription(items: CreateParcelInput["items"]): string {
  const names = items
    .map((item) =>
      String(item?.name ?? "")
        .replace(/\|/g, "-")
        .trim(),
    )
    .filter(Boolean)
    .map((name, i) => {
      const qty = Number(items[i]?.quantity ?? 1);
      return qty > 1 ? `${name} x${qty}` : name;
    });
  const text = names.join(", ").trim();
  return text ? text.slice(0, 255) : "Commande";
}

function wilayaCodeFromId(cityTerritoryId: string): number {
  const code = Number.parseInt(String(cityTerritoryId), 10);
  if (!Number.isInteger(code) || code < 1 || code > 58) fail("invalidInput");
  return code;
}

function wilayaCodeFromName(raw: string): number {
  const latin = matchWilaya(raw);
  const entry = latin ? WILAYAS.find((w) => w.latin === latin) : undefined;
  const code = entry ? Number(entry.code) : NaN;
  if (!Number.isInteger(code) || code < 1 || code > 58) fail("invalidInput");
  return code;
}

function communeNameFromId(districtTerritoryId: string, fallback?: string | null): string {
  const raw = String(districtTerritoryId ?? "");
  const idx = raw.indexOf(":");
  const name = (idx >= 0 ? raw.slice(idx + 1) : raw).trim();
  return name || String(fallback ?? "").trim();
}

interface DzshipWilaya {
  code: number;
  nameFr?: string;
  nameAr?: string;
}

interface DzshipCommune {
  wilayaCode: number;
  nameFr: string;
  nameAr?: string;
}

interface DzshipDesk {
  id: string;
  name: string;
  wilayaCode?: number;
  communeName?: string | null;
  address?: string | null;
}

export function createDzshipAdapter(config: DzshipCourierConfig): CarrierAdapter {
  const codAmount = (amount: number) =>
    config.roundCodTo10 ? Math.round(amount / 10) * 10 : Math.round(amount);

  return {
    key: config.key,
    displayName: config.displayName,
    credentialFields: config.credentialFields,

    async testConnection(ctx) {
      try {
        // Rates validates credentials against the courier account.
        await requestJson(ctx, config, "POST", "/v1/rates", {
          ...credentialsBody(ctx, config),
          query: { fromWilaya: 16, toWilaya: 16, deliveryType: "home" },
        });
        return { ok: true, message: CARRIER_MESSAGES.connectSuccess };
      } catch (error) {
        return {
          ok: false,
          message: error instanceof CarrierHttpError ? error.message : CARRIER_MESSAGES.generic,
        };
      }
    },

    async listTerritories(ctx) {
      const [wilayas, communes] = await Promise.all([
        requestJson<DzshipWilaya[]>(ctx, config, "GET", "/v1/wilayas"),
        requestJson<DzshipCommune[]>(ctx, config, "GET", "/v1/communes"),
      ]);
      const territories: CarrierTerritory[] = [];
      for (const w of wilayas ?? []) {
        territories.push({
          id: String(w.code),
          code: w.code,
          name: w.nameFr ?? String(w.code),
          level: "wilaya",
          parentId: null,
          hasHomeDelivery: true,
          hasPickupPoint: true,
        });
      }
      for (const c of communes ?? []) {
        territories.push({
          id: `${c.wilayaCode}:${c.nameFr}`,
          code: c.wilayaCode,
          name: c.nameFr,
          level: "commune",
          parentId: String(c.wilayaCode),
          hasHomeDelivery: true,
          hasPickupPoint: true,
        });
      }
      return territories;
    },

    async listHubs(ctx, cityTerritoryId) {
      if (!cityTerritoryId) return [];
      try {
        const desks = await requestJson<DzshipDesk[]>(ctx, config, "POST", "/v1/desks", {
          ...credentialsBody(ctx, config),
          wilayaCode: wilayaCodeFromId(cityTerritoryId),
        });
        return (desks ?? []).map((d): CarrierHub => ({
          id: String(d.id),
          name: d.name,
          isPickupPoint: true,
          address: d.address ?? null,
          cityTerritoryId: String(d.wilayaCode ?? wilayaCodeFromId(cityTerritoryId)),
        }));
      } catch {
        return []; // No desk list for this courier/wilaya (422) — home delivery only.
      }
    },

    async resolveReadyStateId() {
      return null; // dzship has no workflow ready-state concept.
    },

    async quoteDelivery(ctx, input) {
      const query: Record<string, unknown> = {
        toWilaya: wilayaCodeFromName(input.wilaya),
        deliveryType: input.deliveryType === "desk" ? "stopdesk" : "home",
      };
      const commune = input.commune?.trim();
      if (commune) query["toCommune"] = commune;
      const fromWilaya = Number(ctx.settings?.["fromWilaya"]);
      if (Number.isInteger(fromWilaya) && fromWilaya >= 1 && fromWilaya <= 58) {
        query["fromWilaya"] = fromWilaya;
      }
      const rate = await requestJson<{ deliveryFee?: number }>(ctx, config, "POST", "/v1/rates", {
        ...credentialsBody(ctx, config),
        query,
      });
      const price = Number(rate?.deliveryFee);
      if (!Number.isFinite(price) || price < 0) fail("rateNotFound");
      return { price, deliveryType: input.deliveryType };
    },

    async createParcel(ctx, input) {
      const wilayaCode = wilayaCodeFromId(input.cityTerritoryId);
      const communeName = communeNameFromId(input.districtTerritoryId, input.commune);
      const isDesk = input.deliveryType === "desk";
      const body: Record<string, unknown> = {
        ...credentialsBody(ctx, config),
        order: {
          reference: input.orderNumber || input.orderId,
          recipient: {
            fullName: input.customerName,
            phone: normalizePhoneForDzship(input.phone),
            wilayaCode,
            communeName,
            ...(input.address ? { addressLine: input.address.slice(0, 255) } : {}),
          },
          deliveryType: isDesk ? "stopdesk" : "home",
          ...(isDesk && input.hubId ? { stopDeskId: input.hubId } : {}),
          productList: productDescription(input.items),
          codAmount: codAmount(input.amount),
        },
      };
      const created = await requestJson<{
        trackingNumber?: string;
        courierReference?: string;
        status?: string;
      }>(ctx, config, "POST", "/v1/orders", body);
      const dzTracking = String(created.trackingNumber ?? "").trim();
      const reference = String(created.courierReference ?? "").trim();
      if (!dzTracking && !reference) fail("trackingMissing");
      return {
        // provider_id is the id /v1/track accepts. Terminal: that is the
        // order id; its TD- reference is customer-facing and used for labels.
        providerId: dzTracking,
        trackingNumber: config.labelUsesReference ? reference || dzTracking : dzTracking,
        providerStatus: String(created.status ?? "created"),
        labelUrl: null,
      };
    },

    async getParcel(ctx, providerId) {
      const tracked = await requestJson<{
        trackingNumber?: string;
        status?: string;
        rawStatus?: string;
        events?: Array<{ status?: string }>;
      }>(ctx, config, "POST", "/v1/track", {
        ...credentialsBody(ctx, config),
        trackingNumber: providerId,
      });
      const raw = String(tracked.rawStatus ?? tracked.status ?? "");
      return {
        id: providerId,
        trackingNumber: String(tracked.trackingNumber ?? providerId),
        stateRaw: raw || null,
        situationRaw: null,
        isReturn: raw === "returned" || raw === "return_in_transit",
        externalId: providerId,
      } satisfies ParcelSnapshot;
    },

    async generateLabel(ctx, trackingNumber) {
      const value = String(trackingNumber ?? "").trim();
      if (!value) return null;
      const label = await requestJson<{ format?: string; data?: string; url?: string }>(
        ctx,
        config,
        "POST",
        "/v1/label",
        { ...credentialsBody(ctx, config), trackingNumber: value },
      );
      if (label.format === "url" && label.url) return label.url;
      if (label.data && label.format === "pdf") return `data:application/pdf;base64,${label.data}`;
      if (label.data) return `data:application/octet-stream;base64,${label.data}`;
      return label.url ?? null;
    },

    async cancelParcel(ctx, providerId) {
      await requestJson(ctx, config, "POST", "/v1/cancel", {
        ...credentialsBody(ctx, config),
        trackingNumber: providerId,
      });
    },

    mapStatus(input): StatusMapping {
      const raw = String(input.stateRaw ?? input.situationRaw ?? input.eventType ?? "");
      const providerStatus = raw.trim() ? raw.trim() : "unknown";
      return {
        providerStatus,
        orderStatus: providerStatus === "delivered" ? "delivered" : null,
        returnPending: providerStatus === "returned" || providerStatus === "return_in_transit",
        raw: raw || null,
      };
    },

    async ensureWebhook(): Promise<WebhookSetup> {
      // dzship does not forward courier webhooks; status comes from polling sync.
      return { endpointId: "", secret: "" };
    },

    async verifyWebhook() {
      return false;
    },

    parseWebhook(): WebhookEvent | null {
      return null;
    },
  };
}

export const ecomdeliveryAdapter = createDzshipAdapter({
  key: "ecomdelivery",
  displayName: "Ecom Delivery",
  courier: "ecomdelivery",
  credentialFields: ["apiKey", "apiToken"],
});

export const osenexpressAdapter = createDzshipAdapter({
  key: "osenexpress",
  displayName: "OSEN Logistic",
  courier: "osenexpress",
  credentialFields: ["token"],
  roundCodTo10: true,
});

export const terminaldeliveryAdapter = createDzshipAdapter({
  key: "terminaldelivery",
  displayName: "Terminal One Delivery",
  courier: "terminaldelivery",
  credentialFields: ["token"],
  labelUsesReference: true,
});

export const zimouAdapter = createDzshipAdapter({
  key: "zimou",
  displayName: "Zimou Express",
  courier: "zimou",
  credentialFields: ["token"],
});
