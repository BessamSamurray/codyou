// ZR Express (new platform) adapter.
// Every endpoint, field name and status below comes from docs/carriers/zrexpress.md.
import {
  hmacSha256Base64,
  matchWilaya,
  normalizePhone,
  sha256Hex,
  timingSafeEqual,
} from "../helpers.ts";
import { CARRIER_MESSAGES, type CarrierMessageKey } from "./messages.ts";
import { carrierBaseUrl, carrierFetch, ensureOk, parseJson, CarrierHttpError } from "./http.ts";
import type {
  AddressResolution,
  CarrierAdapter,
  CarrierHub,
  CarrierRequestContext,
  CarrierTerritory,
  CreateParcelInput,
  DeliveryQuote,
  DeliveryQuoteInput,
  ParcelSnapshot,
  WebhookEvent,
  WebhookSetup,
} from "./types.ts";

const API_VERSION = "1";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const WEBHOOK_EVENT_TYPES = [
  "parcel.state.updated",
  "parcel.state.situation.created",
  "parcel.isReturn.updated",
] as const;
const WEBHOOK_TOLERANCE_SECONDS = 300;

// Documented core state slugs. Delivered is handled separately.
const DOCUMENTED_STATE_SLUGS = [
  "commande_recue",
  "en_traitement",
  "appel_confirmation",
  "commande_confirmee",
  "en_preparation",
  "pret_a_expedier",
  "confirme_au_bureau",
  "dispatch",
  "vers_wilaya",
  "en_livraison",
  "sortie_en_livraison",
  "encaisse",
  "recouvert",
];

interface ZRCredentials {
  apiKey: string;
  tenantId: string;
  webhookSecret?: string;
  webhookEndpointId?: string;
}

function fail(key: CarrierMessageKey): never {
  throw new CarrierHttpError(0, key);
}

function readCredentials(ctx: CarrierRequestContext): ZRCredentials {
  const credentials = ctx.credentials ?? {};
  const apiKey = credentials["apiKey"];
  const tenantId = credentials["tenantId"];
  if (typeof apiKey !== "string" || !apiKey.trim()) fail("invalidApiKey");
  if (typeof tenantId !== "string" || !UUID_RE.test(tenantId.trim())) fail("invalidTenant");

  const result: ZRCredentials = { apiKey: apiKey.trim(), tenantId: tenantId.trim() };
  const secret = credentials["webhookSecret"];
  const endpointId = credentials["webhookEndpointId"];
  if (typeof secret === "string" && secret.trim()) result.webhookSecret = secret.trim();
  if (typeof endpointId === "string" && endpointId.trim())
    result.webhookEndpointId = endpointId.trim();
  return result;
}

function headers(ctx: CarrierRequestContext): Record<string, string> {
  const credentials = readCredentials(ctx);
  return {
    accept: "application/json",
    // The docs list both X-Api-Key and bearerAuth; sending both matches the
    // working ZR Express integration used previously and is harmless when ignored.
    Authorization: `Bearer ${credentials["apiKey"]}`,
    "X-Tenant": credentials["tenantId"],
    "X-Api-Key": credentials["apiKey"],
  };
}

function endpoint(ctx: CarrierRequestContext, path: string): string {
  return `${carrierBaseUrl(ctx.settings)}/api/v${API_VERSION}${path}`;
}

async function requestJson<T>(
  ctx: CarrierRequestContext,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; data: T | null }> {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = { "content-type": "application/json" };
  }
  const response = await carrierFetch(endpoint(ctx, path), headers(ctx), init, ctx.fetchImpl);
  ensureOk(response);
  return { status: response.status, data: await parseJson<T>(response) };
}

function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function slugify(value: string): string {
  return stripAccents(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeTerritoryName(value: string): string {
  let out = stripAccents(String(value ?? ""))
    .toLowerCase()
    .trim();
  out = out
    .replace(/ـ/g, "")
    .replace(/^(ال|el |al )/i, "")
    .replace(/\s+/g, " ")
    .trim();
  out = out
    .replace(/\b(wilaya|commune|daira)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return out;
}

function sameName(a: string, b: string): boolean {
  const left = normalizeTerritoryName(a);
  const right = normalizeTerritoryName(b);
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
}

function isLevel(territory: CarrierTerritory, level: "wilaya" | "commune"): boolean {
  return slugify(territory.level) === level;
}

/** Pure territory matching against documented fields. Exported for unit tests. */
export function resolveTerritories(
  territories: CarrierTerritory[],
  wilayaRaw: string,
  communeRaw?: string | null,
): AddressResolution {
  const matchedWilaya = matchWilaya(wilayaRaw);
  const wilayaCandidates = territories.filter((territory) => {
    if (!isLevel(territory, "wilaya")) return false;
    if (sameName(territory.name, wilayaRaw)) return true;
    if (matchedWilaya && sameName(territory.name, matchedWilaya)) return true;
    const code = String(territory.code ?? "").padStart(2, "0");
    const rawCode = String(wilayaRaw ?? "")
      .replace(/^dz[\s-]*/i, "")
      .trim()
      .padStart(2, "0");
    return code === rawCode;
  });

  if (wilayaCandidates.length === 0) {
    return { resolved: false, choices: [], reason: "wilaya" };
  }
  if (wilayaCandidates.length > 1) {
    return { resolved: false, choices: wilayaCandidates, reason: "wilaya" };
  }
  const city = wilayaCandidates[0];
  if (!city) return { resolved: false, choices: [], reason: "wilaya" };

  if (!communeRaw || !String(communeRaw).trim()) {
    return { resolved: false, cityTerritoryId: city.id, choices: [], reason: "commune" };
  }
  const communes = territories.filter(
    (territory) => isLevel(territory, "commune") && territory.parentId === city.id,
  );
  const communeCandidates = communes.filter((territory) =>
    sameName(territory.name, String(communeRaw)),
  );
  if (communeCandidates.length !== 1) {
    return {
      resolved: false,
      cityTerritoryId: city.id,
      choices: communeCandidates.length > 0 ? communeCandidates : communes,
      reason: "commune",
    };
  }
  const district = communeCandidates[0];
  if (!district) return { resolved: false, choices: communes, reason: "commune" };
  return {
    resolved: true,
    cityTerritoryId: city.id,
    districtTerritoryId: district.id,
    choices: [],
  };
}

function normalizePhoneForCarrier(raw: string | null | undefined): string {
  const local = normalizePhone(String(raw ?? ""));
  if (local) return `+213${local.slice(1)}`;
  const trimmed = String(raw ?? "").replace(/[\s().-]/g, "");
  if (/^\+213[567]\d{8}$/.test(trimmed)) return trimmed;
  fail("invalidInput");
}

function productDescription(items: CreateParcelInput["items"]): string {
  const names = items
    .map((item) =>
      String(item?.name ?? "")
        .replace(/\|/g, "-")
        .trim(),
    )
    .filter(Boolean);
  const truncated = names.join(", ").trim().slice(0, 100);
  return truncated.length >= 2 ? truncated : "طلب";
}

async function deterministicCustomerId(orderId: string): Promise<string> {
  const digest = await sha256Hex(orderId);
  return `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
}

function stateName(parcel: Record<string, unknown>): string | null {
  const state = parcel["state"];
  if (!state || typeof state !== "object") return null;
  const name = (state as Record<string, unknown>)["name"];
  return typeof name === "string" && name.trim() ? name : null;
}

function situationName(parcel: Record<string, unknown>): string | null {
  const situation = parcel["situation"];
  if (!situation || typeof situation !== "object") return null;
  const value = situation as Record<string, unknown>;
  const slug = value["slug"];
  if (typeof slug === "string" && slug.trim()) return slug;
  const name = value["name"];
  return typeof name === "string" && name.trim() ? name : null;
}

function snapshotFromParcel(parcel: Record<string, unknown>): ParcelSnapshot {
  const id = typeof parcel["id"] === "string" ? parcel["id"] : "";
  const tracking = parcel["trackingNumber"];
  const externalId = parcel["externalId"];
  return {
    id,
    trackingNumber: typeof tracking === "string" && tracking.trim() ? tracking : null,
    stateRaw: stateName(parcel),
    situationRaw: situationName(parcel),
    isReturn: parcel["isReturn"] === true,
    externalId: typeof externalId === "string" && externalId.trim() ? externalId : null,
  };
}

async function findReadyStateId(ctx: CarrierRequestContext): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data } = await requestJson<{
      items?: Array<Record<string, unknown>> | null;
      hasNext?: boolean;
    }>(ctx, "POST", "/workflows/search", {
      pageNumber: page,
      pageSize: 100,
    });
    const workflows = data?.["items"] ?? [];
    const workflow = workflows.find((item) => item["isDefault"] === true) ?? workflows[0];
    if (workflow) {
      const states = workflow["states"];
      if (Array.isArray(states)) {
        for (const state of states) {
          if (!state || typeof state !== "object") continue;
          const value = state as Record<string, unknown>;
          const candidates = [value["name"], value["description"]]
            .filter((candidate): candidate is string => typeof candidate === "string")
            .map(slugify);
          if (
            candidates.some(
              (candidate) => candidate === "pret_a_expedier" || candidate === "ready_to_dispatch",
            )
          ) {
            return typeof value["id"] === "string" ? value["id"] : null;
          }
        }
      }
    }
    if (data?.["hasNext"] !== true) break;
  }
  return null;
}

/** Returns the effective price for the requested delivery type, or null. */
function pickDeliveryPrice(prices: unknown, deliveryType: "home" | "desk"): number | null {
  if (!Array.isArray(prices)) return null;
  const wanted = deliveryType === "home" ? "home" : "pickup_point";
  for (const entry of prices) {
    if (!entry || typeof entry !== "object") continue;
    const value = entry as Record<string, unknown>;
    if (slugify(String(value["deliveryType"] ?? "")) !== wanted) continue;
    const price = Number(value["price"]);
    if (Number.isFinite(price) && price >= 0) return price;
  }
  return null;
}

/** Effective rate for one territory; a 404 means "no price configured" here. */
async function fetchTerritoryRate(
  ctx: CarrierRequestContext,
  territoryId: string,
): Promise<Record<string, unknown> | null> {
  try {
    const { data } = await requestJson<Record<string, unknown>>(
      ctx,
      "GET",
      `/delivery-pricing/rates/${encodeURIComponent(territoryId)}`,
    );
    return data ?? null;
  } catch (error) {
    if (error instanceof CarrierHttpError && error.messageKey === "notFound") return null;
    throw error;
  }
}

async function fetchParcel(
  ctx: CarrierRequestContext,
  providerId: string,
): Promise<ParcelSnapshot> {
  if (!UUID_RE.test(providerId)) fail("invalidInput");
  const { data } = await requestJson<Record<string, unknown>>(
    ctx,
    "GET",
    `/parcels/${encodeURIComponent(providerId)}`,
  );
  if (!data) fail("notFound");
  return snapshotFromParcel(data);
}

export const zrexpressAdapter: CarrierAdapter = {
  key: "zrexpress",
  displayName: "ZR Express",

  async testConnection(ctx) {
    try {
      await requestJson(ctx, "POST", "/territories/search", {
        pageNumber: 1,
        pageSize: 1,
        orderBy: ["code asc"],
      });
      return { ok: true, message: "تم الاتصال بنجاح." };
    } catch (error) {
      if (error instanceof CarrierHttpError && error.messageKey === "authFailed") {
        return { ok: false, message: CARRIER_MESSAGES.apiNotActive };
      }
      return {
        ok: false,
        message: error instanceof CarrierHttpError ? error.message : CARRIER_MESSAGES.network,
      };
    }
  },

  async listTerritories(ctx) {
    const result: CarrierTerritory[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data } = await requestJson<{
        items?: Array<Record<string, unknown>> | null;
        hasNext?: boolean;
      }>(ctx, "POST", "/territories/search", {
        pageNumber: page,
        pageSize: 1000,
        orderBy: ["code asc"],
      });
      for (const item of data?.["items"] ?? []) {
        if (typeof item["id"] !== "string" || typeof item["name"] !== "string") continue;
        const delivery = item["delivery"];
        const deliveryObject =
          delivery && typeof delivery === "object" ? (delivery as Record<string, unknown>) : {};
        const code = Number(item["code"] ?? 0);
        result.push({
          id: item["id"],
          code: Number.isFinite(code) ? code : 0,
          name: item["name"],
          level: typeof item["level"] === "string" ? item["level"] : "",
          parentId: typeof item["parentId"] === "string" ? item["parentId"] : null,
          hasHomeDelivery: deliveryObject["hasHomeDelivery"] === true,
          hasPickupPoint: deliveryObject["hasPickupPoint"] === true,
        });
      }
      if (data?.["hasNext"] !== true) break;
    }
    return result;
  },

  async listHubs(ctx, cityTerritoryId) {
    const hubs: CarrierHub[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data } = await requestJson<{
        items?: Array<Record<string, unknown>> | null;
        hasNext?: boolean;
      }>(ctx, "POST", "/hubs/search", {
        pageNumber: page,
        pageSize: 1000,
        orderBy: ["name asc"],
      });
      for (const item of data?.["items"] ?? []) {
        if (typeof item["id"] !== "string") continue;
        const address =
          item["address"] && typeof item["address"] === "object"
            ? (item["address"] as Record<string, unknown>)
            : {};
        hubs.push({
          id: item["id"],
          name: typeof item["name"] === "string" ? item["name"] : "",
          // OpenAPI uses isPickupPoint; the prose table writes IsPickupPoint.
          isPickupPoint: item["isPickupPoint"] === true || item["IsPickupPoint"] === true,
          address: typeof address["street"] === "string" ? address["street"] : null,
          cityTerritoryId:
            typeof address["cityTerritoryId"] === "string" ? address["cityTerritoryId"] : null,
        });
      }
      if (data?.["hasNext"] !== true) break;
    }
    return hubs.filter(
      (hub) => hub.isPickupPoint && (!cityTerritoryId || hub.cityTerritoryId === cityTerritoryId),
    );
  },

  async resolveReadyStateId(ctx) {
    return findReadyStateId(ctx);
  },

  async quoteDelivery(ctx, input: DeliveryQuoteInput): Promise<DeliveryQuote> {
    const territories = await zrexpressAdapter.listTerritories(ctx);
    const resolution = resolveTerritories(territories, input.wilaya, input.commune ?? null);
    // Prefer the commune price and fall back to the wilaya price when the
    // commune is missing, ambiguous, or has no price for the requested type.
    const territoryIds: string[] = [];
    if (resolution.districtTerritoryId) territoryIds.push(resolution.districtTerritoryId);
    if (resolution.cityTerritoryId && !territoryIds.includes(resolution.cityTerritoryId)) {
      territoryIds.push(resolution.cityTerritoryId);
    }
    if (territoryIds.length === 0) fail("territoryMissing");

    for (const territoryId of territoryIds) {
      const data = await fetchTerritoryRate(ctx, territoryId);
      if (!data) continue;
      const price = pickDeliveryPrice(data["deliveryPrices"], input.deliveryType);
      if (price === null) continue;
      const name = data["toTerritoryName"];
      const level = data["toTerritoryLevel"];
      return {
        price,
        deliveryType: input.deliveryType,
        territoryName: typeof name === "string" && name.trim() ? name : null,
        territoryLevel: typeof level === "string" && level.trim() ? level : null,
      };
    }
    fail("rateNotFound");
  },

  async createParcel(ctx, input) {
    const orderId = String(input.orderId ?? "").trim();
    if (!orderId) fail("invalidInput");
    const customerName = String(input.customerName ?? "").trim();
    if (customerName.length < 2 || customerName.length > 100) fail("invalidInput");
    if (!UUID_RE.test(input.cityTerritoryId) || !UUID_RE.test(input.districtTerritoryId)) {
      fail("invalidInput");
    }
    const phone = normalizePhoneForCarrier(input.phone);
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 150_000) fail("invalidInput");
    if (input.deliveryType !== "home" && input.deliveryType !== "desk") fail("invalidInput");

    const rawItems = input.items;
    if (!Array.isArray(rawItems)) fail("invalidInput");
    const items: Array<{
      productName: string;
      unitPrice: number;
      quantity: number;
      stockType: string;
    }> = [];
    for (const item of rawItems) {
      if (!item) continue;
      const quantity = Math.trunc(Number(item.quantity));
      const unitPrice = Number(item.price);
      const productName = String(item.name ?? "")
        .replace(/\|/g, "-")
        .trim();
      if (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0 ||
        !productName
      )
        continue;
      items.push({ productName, unitPrice, quantity, stockType: "none" });
    }
    if (items.length === 0) fail("invalidInput");

    const stateId = await findReadyStateId(ctx);
    if (!stateId) fail("readyStateMissing");

    const deliveryType = input.deliveryType === "desk" ? "pickup-point" : "home";
    if (deliveryType === "pickup-point" && !input.hubId) fail("hubMissing");

    const body: Record<string, unknown> = {
      customer: {
        customerId: await deterministicCustomerId(orderId),
        name: customerName.slice(0, 100),
        phone: { number1: phone },
      },
      deliveryAddress: {
        cityTerritoryId: input.cityTerritoryId,
        districtTerritoryId: input.districtTerritoryId,
        street: input.address ? String(input.address).slice(0, 250) : null,
      },
      orderedProducts: items,
      deliveryType,
      description: productDescription(rawItems),
      amount,
      externalId: orderId.slice(0, 100),
      stateId,
    };
    if (deliveryType === "pickup-point" && input.hubId) body["hubId"] = input.hubId;

    const { data: created } = await requestJson<{ id?: string }>(ctx, "POST", "/parcels", body);
    const createdId = created?.id;
    if (!createdId || !UUID_RE.test(createdId)) fail("trackingMissing");
    const parcel = await fetchParcel(ctx, createdId);
    if (!parcel.trackingNumber) fail("trackingMissing");
    return {
      providerId: parcel.id,
      trackingNumber: parcel.trackingNumber,
      providerStatus: parcel.stateRaw ?? "unknown",
      labelUrl: null,
    };
  },

  async getParcel(ctx, providerId) {
    return fetchParcel(ctx, providerId);
  },

  async generateLabel(ctx, trackingNumber) {
    const value = String(trackingNumber ?? "").trim();
    if (!value) fail("invalidInput");
    const { data } = await requestJson<{
      parcelLabelFiles?: Array<{ trackingNumber?: string | null; fileUrl?: string | null }> | null;
      failedTrackingNumbers?: string[] | null;
    }>(ctx, "POST", "/parcels/labels/individual", {
      trackingNumbers: [value],
    });
    const file = (data?.["parcelLabelFiles"] ?? []).find(
      (item) => item?.["fileUrl"] && (!item["trackingNumber"] || item["trackingNumber"] === value),
    );
    if (!file?.["fileUrl"]) fail("labelFailed");
    return file["fileUrl"];
  },

  async cancelParcel(ctx, providerId) {
    if (!UUID_RE.test(providerId)) fail("invalidInput");
    const response = await carrierFetch(
      endpoint(ctx, `/parcels/${encodeURIComponent(providerId)}`),
      headers(ctx),
      { method: "DELETE" },
      ctx.fetchImpl,
    );
    if (response.status === 404) return;
    ensureOk(response);
  },

  mapStatus(input) {
    const stateRaw = input.stateRaw ?? null;
    const situationRaw = input.situationRaw ?? null;
    const raw = stateRaw ?? situationRaw ?? null;
    const state = slugify(stateRaw ?? "");
    const eventType = input.eventType ?? "";
    const returnEvent =
      eventType === "parcel.isReturn.updated" || slugify(eventType) === "parcel_isreturn_updated";
    const isReturn = input.isReturn === true || (returnEvent && input.isReturn !== false);

    if (isReturn) {
      return { providerStatus: "returned", orderStatus: null, returnPending: true, raw };
    }
    if (state === "livre") {
      return { providerStatus: "delivered", orderStatus: "delivered", returnPending: false, raw };
    }
    if (state && DOCUMENTED_STATE_SLUGS.includes(state)) {
      return { providerStatus: state, orderStatus: null, returnPending: false, raw };
    }
    return { providerStatus: "unknown", orderStatus: null, returnPending: false, raw };
  },

  async ensureWebhook(ctx, url): Promise<WebhookSetup> {
    const { data: list } = await requestJson<{
      endpoints?: Array<{ id?: string | null; url?: string | null }> | null;
    }>(ctx, "GET", "/webhooks/endpoints");
    const existing = (list?.["endpoints"] ?? []).find(
      (item) => item?.["url"] === url && item["id"],
    );
    let endpointId: string | null = existing?.["id"] ?? null;
    if (!endpointId) {
      const { data: created } = await requestJson<{ id?: string | null }>(
        ctx,
        "POST",
        "/webhooks/endpoints",
        {
          url,
          description: "COD DZ parcel updates",
          eventTypes: [...WEBHOOK_EVENT_TYPES],
        },
      );
      endpointId = created?.["id"] ?? null;
    }
    if (!endpointId) fail("webhookNotConfigured");

    const { data: secretResponse } = await requestJson<{ secret?: string | null }>(
      ctx,
      "GET",
      `/webhooks/endpoints/${encodeURIComponent(endpointId)}/secret`,
    );
    const secret = secretResponse?.["secret"];
    if (!secret) fail("webhookNotConfigured");
    return { endpointId, secret };
  },

  async verifyWebhook(ctx, incomingHeaders, rawBody) {
    const credentials = readCredentials(ctx);
    if (!credentials.webhookSecret) fail("webhookNotConfigured");
    const id = incomingHeaders["svix-id"];
    const timestamp = incomingHeaders["svix-timestamp"];
    const signatureHeader = incomingHeaders["svix-signature"];
    if (!id || !timestamp || !signatureHeader) return false;

    const seconds = Number(timestamp);
    const nowSeconds = Math.floor((ctx.now?.() ?? Date.now()) / 1000);
    if (!Number.isFinite(seconds) || Math.abs(nowSeconds - seconds) > WEBHOOK_TOLERANCE_SECONDS) {
      return false;
    }

    const secret = credentials.webhookSecret.replace(/^whsec_/i, "");
    const expected = await hmacSha256Base64(secret, `${id}.${timestamp}.${rawBody}`);
    return signatureHeader.split(" ").some((part) => {
      const value = part.split(",")[1] ?? part;
      return timingSafeEqual(value, expected);
    });
  },

  parseWebhook(rawBody) {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object") return null;
      const envelope = parsed as Record<string, unknown>;
      const eventType = envelope["eventType"];
      if (
        typeof eventType !== "string" ||
        !WEBHOOK_EVENT_TYPES.includes(eventType as (typeof WEBHOOK_EVENT_TYPES)[number])
      )
        return null;
      const data = envelope["data"];
      if (!data || typeof data !== "object") return null;
      const parcel = snapshotFromParcel(data as Record<string, unknown>);
      if (!parcel.id) return null;
      const occurredAt = envelope["occurredAt"];
      return {
        eventType,
        occurredAt: typeof occurredAt === "string" ? occurredAt : null,
        parcel,
      } satisfies WebhookEvent;
    } catch {
      return null;
    }
  },
};
