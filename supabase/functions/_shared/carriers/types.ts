// Shared carrier adapter contracts. Built only from docs/carriers/zrexpress.md.

export type CarrierKey =
  "zrexpress" | "guepex" | "ecomdelivery" | "osenexpress" | "terminaldelivery" | "zimou";

export interface CarrierRequestContext {
  /** Decrypted JSON from carrier_credentials. Never returned to the browser. */
  credentials: Record<string, unknown>;
  /** Non-secret JSON from carrier_connections.settings. */
  settings?: Record<string, unknown> | null;
  /** Injectable for tests; production uses the global fetch. */
  fetchImpl?: typeof fetch;
  /** Injectable clock for webhook replay checks. */
  now?: () => number;
}

export interface CarrierTerritory {
  id: string;
  code: number;
  name: string;
  level: string;
  parentId: string | null;
  hasHomeDelivery: boolean;
  hasPickupPoint: boolean;
}

export interface CarrierHub {
  id: string;
  name: string;
  isPickupPoint: boolean;
  address?: string | null;
  cityTerritoryId?: string | null;
}

export interface AddressResolution {
  resolved: boolean;
  cityTerritoryId?: string;
  districtTerritoryId?: string;
  street?: string | null;
  /** Returned when resolved is false so the merchant can choose manually. */
  choices: CarrierTerritory[];
  reason?: "wilaya" | "commune" | "missing";
}

export interface ParcelItemInput {
  name: string;
  sku?: string | null;
  quantity: number;
  price: number;
}

export interface CreateParcelInput {
  orderId: string;
  orderNumber?: string | null;
  customerName: string;
  phone: string;
  wilaya: string;
  commune?: string | null;
  address?: string | null;
  deliveryType: "home" | "desk";
  amount: number;
  items: ParcelItemInput[];
  cityTerritoryId: string;
  districtTerritoryId: string;
  hubId?: string | null;
}

export interface DeliveryQuoteInput {
  wilaya: string;
  commune?: string | null;
  deliveryType: "home" | "desk";
}

export interface DeliveryQuote {
  /** Price in DZD for the requested delivery type. */
  price: number;
  deliveryType: "home" | "desk";
  territoryName?: string | null;
  territoryLevel?: string | null;
}

export interface CreatedParcel {
  providerId: string;
  trackingNumber: string | null;
  providerStatus: string;
  labelUrl: string | null;
}

export interface ParcelSnapshot {
  id: string;
  trackingNumber: string | null;
  stateRaw: string | null;
  situationRaw: string | null;
  isReturn: boolean;
  externalId: string | null;
}

export interface StatusMapping {
  /** Stable local status name. Unknown raw values are reported as "unknown". */
  providerStatus: string;
  /** Local order status change, if the documented state warrants one. */
  orderStatus: "delivered" | null;
  returnPending: boolean;
  raw: string | null;
}

export interface ConnectionTest {
  ok: boolean;
  message: string;
}

export interface WebhookSetup {
  endpointId: string;
  secret: string;
}

export interface WebhookEvent {
  eventType: string;
  occurredAt: string | null;
  parcel: ParcelSnapshot;
}

export interface CarrierAdapter {
  readonly key: CarrierKey;
  /** Human-readable carrier name stored on shipments/orders. */
  readonly displayName?: string;
  /** Credential field names the merchant must provide to connect. */
  readonly credentialFields?: readonly string[];
  testConnection(ctx: CarrierRequestContext): Promise<ConnectionTest>;
  listTerritories(ctx: CarrierRequestContext): Promise<CarrierTerritory[]>;
  listHubs(ctx: CarrierRequestContext, cityTerritoryId?: string): Promise<CarrierHub[]>;
  /** Effective delivery price for a route, when the carrier API exposes pricing. */
  quoteDelivery?(ctx: CarrierRequestContext, input: DeliveryQuoteInput): Promise<DeliveryQuote>;
  resolveReadyStateId(ctx: CarrierRequestContext): Promise<string | null>;
  createParcel(ctx: CarrierRequestContext, input: CreateParcelInput): Promise<CreatedParcel>;
  getParcel(ctx: CarrierRequestContext, providerId: string): Promise<ParcelSnapshot>;
  generateLabel(ctx: CarrierRequestContext, trackingNumber: string): Promise<string | null>;
  cancelParcel(ctx: CarrierRequestContext, providerId: string): Promise<void>;
  mapStatus(input: {
    stateRaw?: string | null;
    situationRaw?: string | null;
    isReturn?: boolean;
    eventType?: string | null;
  }): StatusMapping;
  ensureWebhook(ctx: CarrierRequestContext, url: string): Promise<WebhookSetup>;
  verifyWebhook(
    ctx: CarrierRequestContext,
    headers: Record<string, string | null>,
    rawBody: string,
  ): Promise<boolean>;
  parseWebhook(rawBody: string): WebhookEvent | null;
}
