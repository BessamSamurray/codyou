# ZR Express (new platform) API reference

Source of truth for the ZR Express carrier integration. Everything below was copied from the official public documentation at <https://docs.zrexpress.app> on 2026-11-29. Only the parts used by this integration are recorded here. Where the official pages disagree, both statements are recorded and the project decision is noted explicitly in the last section.

Official pages used:

- <https://docs.zrexpress.app/docs/getting-started.md> (updatedAt 2025-08-24)
- <https://docs.zrexpress.app/docs/authentication.md> (updatedAt 2026-01-01)
- <https://docs.zrexpress.app/reference/createparcelendpoint.md> (updatedAt 2026-03-26)
- <https://docs.zrexpress.app/reference/getparcelbyidsupplierendpoint.md> (updatedAt 2026-01-14)
- <https://docs.zrexpress.app/reference/getparcelbytrackingnumbersupplierendpoint.md> (updatedAt 2026-01-14)
- <https://docs.zrexpress.app/reference/searchterritoriesendpoint.md> (updatedAt 2026-01-14)
- <https://docs.zrexpress.app/reference/searchhubsendpoint.md> (updatedAt 2026-04-13)
- <https://docs.zrexpress.app/reference/searchworkflowsendpoint.md> (updatedAt 2026-01-14)
- <https://docs.zrexpress.app/reference/updateparcelstateendpoint.md> (updatedAt 2026-01-14)
- <https://docs.zrexpress.app/reference/deleteparcelendpoint.md> (updatedAt 2025-11-08)
- <https://docs.zrexpress.app/reference/generateindividuallabelsendpoint.md> (updatedAt 2026-01-14)
- <https://docs.zrexpress.app/docs/webhooks.md>, `webhook-integration-guide.md`, `webhook-event-types.md`, `webhook-payload-reference.md`, `webhooks-vs-polling-a-comparison.md` (updatedAt 2026-01-01)
- <https://docs.zrexpress.app/reference/createendpointendpoint.md>, `getendpointsecretendpoint.md`, `listendpointsendpoint.md` (updatedAt 2026-01-01)
- <https://docs.zrexpress.app/reference/rates.md>, `getrateendpoint.md`, `getallratesendpoint.md` (fetched 2026-12-25)

## Base URL, version and transport

- Server: `https://api.zrexpress.app` (from every OpenAPI definition).
- Paths are `/api/v{version}/...`; the OpenAPI `version` path parameter defaults to `"1"`. Some prose examples use `api/v1.0`, but the parameter default in the OpenAPI document is `1`.
- REST verbs: GET, POST, PUT, DELETE, PATCH. Request bodies are JSON.
- Errors use appropriate HTTP status codes (400, 401, 403, 404, etc.) and a problem-details shape: `type`, `title`, `status`, `detail`, optional `errors[]` (`code`, `description`, `type`) and `traceId`.
- Access to specific endpoints depends on the supplier's role and permissions. Parcel endpoints require `SupplierParcelsManagerRole` or `SupplierAdminRole`.

## Authentication

- A **Secret API Key (token)** is generated in the portal under **API Rest → Token API**. The full token is shown only once.
- Out-of-Swagger example from the authentication guide:

  ```http
  GET /api/v1/users/profile
  accept: application/json
  X-Api-Key: YOUR-API-KEY
  ```

- Parcel, territory, workflow and webhook endpoint references require two headers on every request:

  | Header      | Required | Description (official)                 |
  | ----------- | -------- | -------------------------------------- |
  | `X-Tenant`  | Yes      | Tenant ID required to access this API. |
  | `X-Api-Key` | Yes      | API key required for authentication.   |

- The OpenAPI `securitySchemes` define `apiKey` (`X-Api-Key` header) and `bearerAuth` (HTTP bearer, JWT); the global `security` object lists both. The label page prose and webhook guide prose show `Authorization: Bearer YOUR-ACCESS-TOKEN` instead of `X-Api-Key`. This integration has only an API key and a tenant id, so it uses `X-Api-Key` + `X-Tenant` for all calls (see Project decisions).

## Create parcel

`POST /api/v{version}/parcels` — "Creates a parcel with products." 201 Created returns only the new parcel id.

Request body (`CreateParcelRequest`, field names exactly as documented):

| Field                                           | Type   | Required             | Official description                                                                                                                       |
| ----------------------------------------------- | ------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `customer`                                      | object | Yes                  | Customer details                                                                                                                           |
| `customer.customerId`                           | uuid   | Yes                  | Unique customer ID. A random UUID may be sent if the parcel should not be linked to an existing customer.                                  |
| `customer.name`                                 | string | Yes                  | Customer name, 2–100 characters                                                                                                            |
| `customer.phone`                                | object | Yes                  | Phone details                                                                                                                              |
| `customer.phone.number1`                        | string | Yes                  | Primary phone number, valid international phone number                                                                                     |
| `customer.phone.number2` / `number3`            | string | No                   | Secondary / tertiary phone                                                                                                                 |
| `deliveryAddress`                               | object | No                   | Delivery address details (its two territory ids are required when provided)                                                                |
| `deliveryAddress.cityTerritoryId`               | uuid   | Yes (within address) | City territory ID (wilaya id)                                                                                                              |
| `deliveryAddress.districtTerritoryId`           | uuid   | Yes (within address) | District territory ID (commune id)                                                                                                         |
| `deliveryAddress.street`                        | string | No                   | Street information                                                                                                                         |
| `hubId`                                         | uuid   | No                   | Required when delivery type is `pickup-point`                                                                                              |
| `orderedProducts`                               | array  | Yes                  | At least one product                                                                                                                       |
| `orderedProducts[].productId`                   | uuid   | No                   | Required when `stockType` is `local` or `warehouse`                                                                                        |
| `orderedProducts[].productName`                 | string | Yes                  | Product name                                                                                                                               |
| `orderedProducts[].productSku`                  | string | No                   | Required when `stockType` is `local` or `warehouse`                                                                                        |
| `orderedProducts[].unitPrice`                   | double | Yes                  | Unit price                                                                                                                                 |
| `orderedProducts[].quantity`                    | int32  | Yes                  | Quantity ordered                                                                                                                           |
| `orderedProducts[].length`, `.width`, `.height` | double | No                   | Dimensions                                                                                                                                 |
| `orderedProducts[].weight`                      | double | No                   | Product weight                                                                                                                             |
| `orderedProducts[].stockType`                   | string | Yes (table)          | `local`, `warehouse` or `none`. Products must be either all `warehouse`, or a mix of `local` and `none`. Defaults to `local` when omitted. |
| `deliveryType`                                  | string | Yes                  | Allowed values: `pickup-point`, `home`, `return`                                                                                           |
| `description`                                   | string | Yes                  | Must be between 2 and 250 characters                                                                                                       |
| `stateId`                                       | uuid   | No                   | State identifier; possible values come from the workflow endpoint                                                                          |
| `amount`                                        | double | Yes                  | ≤ 150,000 DZD including delivery fee                                                                                                       |
| `weight.weight`                                 | double | Yes (within weight)  | Actual weight                                                                                                                              |
| `weight.dimensionalWeight`                      | double | No                   | Dimensional weight                                                                                                                         |
| `externalId`                                    | string | No                   | Unique reference ID, max 100 characters, unique across all parcels                                                                         |
| `hubStockId`                                    | uuid   | No                   | Hub where items are stored                                                                                                                 |

Official state rule: if `stateId` is omitted, the parcel is created with status `OrderReceived` and must later be updated to `ReadyToDispatch` for the hub to accept it. To create it directly ready to dispatch, pass the `stateId` corresponding to `ReadyToDispatch`. Workflow state ids are tenant-specific and must be read from `POST /api/v{version}/workflows/search`.

Response: `201 Created` body `{ "id": "uuid" }` only (the tracking number is not in the create response). `400 Bad Request` returns validation details; `404 Not Found` returns a problem-details body.

## Get parcel

- `GET /api/v{version}/parcels/{id}` — `GetParcelResponse`.
- `GET /api/v{version}/parcels/{trackingNumber}?scan=...` — same response shape.

Documented response fields used by this integration: `id` (uuid), `trackingNumber`, `createdAt`, `amount`, `deliveryPrice`, `returnPrice`, `externalId`, `description`, `productsDescription`, `productsStockType`, `deliveryType`, `paymentMethod`, `isReturn`, `type`, `isExchanged`, `returnParcelId`, `lastStateUpdateAt`, `lastSituationUpdateAt`, `state` (`id`, `name`, `description`, `isBlocking`, `isLocked`, `color`), `situation` (`id`, `name`, `description`, `slug`, `metadata`), `lastStateSituationId`, `deliveryAddress` (`street`, `city`, `cityTerritoryId`, `district`, `districtTerritoryId`, `cityTerritoryCode`, `postalCode`, `country`, `hubId`, `hubName`), `customer`, `supplier`, `weight` (`weight`, `dimensionalWeight`, `effectiveWeight`), `orderedProducts`.

## Territories (wilayas and communes)

`POST /api/v{version}/territories/search`

Request fields: `advancedSearch` (`fields`, `keyword`), `keyword`, `advancedFilter` (`logic`, `filters`, `field`, `operator`, `value`), `pageNumber` (≥1), `pageSize` (1–1000), `orderBy` (array of strings), `id` (uuid), `deliveryType`, `includeUnavailable`. The docs' curl example uses `pageSize: 5000` and `orderBy: ["code asc"]`, but the OpenAPI schema caps `pageSize` at 1000.

Response `PagedList_TerritoryResponse`: `items`, `pageNumber`, `pageSize`, `totalCount`, `totalPages`, `hasPrevious`, `hasNext`. Each `TerritoryResponse` has `id` (uuid), `code` (int32), `name`, `postalCode`, `level` ("wilaya"/"commune" per docs), `parentId` (uuid; null for a wilaya), `delivery` (`hasHomeDelivery`, `hasPickupPoint`). Example: Constantine has `code: 25`, `level: "wilaya"`, `parentId: null`.

Create-parcel addresses use `cityTerritoryId` (wilaya) and `districtTerritoryId` (commune) from this endpoint.

## Hubs (pickup points)

`POST /api/v{version}/hubs/search` — the curl example uses `api/v1/hubs/search`; the OpenAPI path parameter defaults to `1`. Headers are `X-Tenant` and `X-Api-Key`.

Request fields are the same search envelope as territories (`advancedSearch`, `keyword`, `advancedFilter`, `pageNumber`, `pageSize`, `orderBy`), plus `onlySortingCentersWhenAvailable` and `includeServices`/`services`. The OpenAPI schema caps `pageSize` at 1000 and `pageNumber` at ≥1.

Response is the same `PagedList` envelope (`items`, `pageNumber`, `pageSize`, `totalCount`, `totalPages`, `hasPrevious`, `hasNext`). Each `HubResponse` has `id` (uuid), `name` (nullable), `type` (nullable), `isPickupPoint` (boolean; the prose table writes `IsPickupPoint`), `address` (`street`, `city`, `cityTerritoryId`, `district`, `districtTerritoryId`, `postalCode`, `country`, `coordinates`), `openingHours`, `phone` and `createdAt`. Example hub types include `sorting-center-hub` and `stopdesk`.

Create-parcel `hubId` is required when `deliveryType` is `pickup-point`; use `isPickupPoint` and `address.cityTerritoryId` to choose a hub for the resolved wilaya.

## Delivery rates

- `GET /api/v{version}/delivery-pricing/rates/{toTerritoryId}` — effective delivery prices for one destination territory (the API applies supplier-specific prices first, then the assigned price list). Headers `X-Tenant` and `X-Api-Key` as everywhere else.
- Response `GetRateResponse`: `toTerritoryId`, `toTerritoryName`, `toTerritoryLevel` (`wilaya` or `commune`), `deliveryPrices[]` of `{ deliveryType: "home" | "pickup-point" | "return", price: number }` (DZD). Example: Baraki commune `home 350, pickup-point 300, return 400`; Oran wilaya `home 500, pickup-point 450, return 500`.
- `404` means no price is configured for that territory; `403` means the API key may not read pricing.
- `GET /api/v{version}/delivery-pricing/rates` returns the same entries for every territory (`rates[]` with `toTerritoryCode` on wilayas).
- Rate lookup for order pricing: use the commune territory when it resolves, otherwise (or when the commune has no price for the requested type) fall back to the wilaya territory. Map order delivery type `home` → `home` and `desk` → `pickup-point`.

## Workflows and states

`POST /api/v{version}/workflows/search`

Request fields same search envelope as territories (`advancedSearch`, `keyword`, `advancedFilter`, `pageNumber`, `pageSize`, `orderBy`). Response items are workflows: `id` (uuid), `name`, `isDefault`, `states[]`. Each state has `id` (uuid), `name`, `description`, `ranking`, `visibleFor`, `editableBy`, `color`, `requirements[]`, `transitions[]` (`id`, `actionName`, `fromStateId`, `toStateId`) and `situations[]` (`id`, `name`, `slug`, `description`, `order`, `requirements`, `metadataType`, `metadataConfiguration`).

Official example workflow names a state `sortie_en_livraison` and shows transitions with `actionName` `retour` and `deliver`.

Documented core state slugs (the "ZRexpress Workflow States and Situations explanation" table): `commande_recue`, `en_traitement`, `appel_confirmation`, `commande_confirmee`, `en_preparation`, `pret_a_expedier`, `confirme_au_bureau`, `dispatch`, `vers_wilaya`, `en_livraison`, `sortie_en_livraison`, `livre`, `encaisse`, `recouvert`. `pret_a_expedier` is "Prêt à expédier"; `livre` is "Livré".

Documented situations include slugs `ne_repond_pas_1`, `ne_repond_pas_2`, `ne_repond_pas_3`, `commune_erronee`, `appel_telephonique`, `sms_envoye`, `reporter_a_une_date_ulterieure`. The docs state that workflows can differ per tenant and that situations provide context within a state.

`PATCH /api/v{version}/parcels/{parcelId}/state` — request `parcelId` (uuid), `newStateId` (uuid), optional `deliveryPersonId`, `arrivalHubId`, `comment`. Response: `parcelId`, `newStateId`, `newStateName`, `trackingNumber`.

## Cancellation

`DELETE /api/v{version}/parcels/{id}` — path `id` (uuid), headers `X-Tenant` and `X-Api-Key`. Prose says `204 No Content` with an `id` in the body; the OpenAPI response says `200 OK` with `DeleteParcelRespone { id?: uuid }`. 400 and 404 problem-details examples are documented.

## Labels

`POST /api/v{version}/parcels/labels/individual`

- Request: `trackingNumbers` (array of strings, required). The detailed section says 1–50 numbers, duplicates removed; the page title says max 100.
- Response `200 OK`: `parcelLabelFiles[]` with `trackingNumber` and `fileUrl` (Azure Blob URL with SAS token to an HTML file), plus `failedTrackingNumbers[]`. If all fail, `parcelLabelFiles` is empty.
- Errors: 400 (invalid trackingNumbers), 401 Unauthorized, 403 Forbidden (insufficient permissions).
- The label page prose uses an `Authorization: Bearer` header; the global OpenAPI security scheme also defines `X-Api-Key`.

## Parcel state history

`GET /api/v{version}/parcels/{parcelId}/state-history` — response is an array of `ParcelStateHistoryDto` with state snapshots. The webhooks guide explicitly recommends webhooks over this polling endpoint: webhooks are real-time, unlimited, complete and efficient; polling is rate-limited and not recommended.

## Webhooks (preferred over polling)

- Management portal uses Svix. Webhook endpoints can also be managed with:
  - `POST /api/v{version}/webhooks/endpoints` — body `url`, `description`, `eventTypes[]`, `headers` (string map). Response `id`, `url`, `description`, `eventTypes`, `createdAt`. Responses 201/400/401/403.
  - `GET /api/v{version}/webhooks/endpoints` — response `endpoints[]` with `id`, `url`, `description`, `eventTypes`, `createdAt`, `updatedAt`. Responses 200/400/401/403. Prose example uses `/api/v1/suppliers/webhooks/endpoints` with `Authorization: Bearer`, but the OpenAPI path is `/api/v{version}/webhooks/endpoints`; a null or empty `eventTypes` means all event types.
  - `GET /api/v{version}/webhooks/endpoints/{endpointId}/secret` — response `{ "secret": "whsec_..." }`. Responses 200/400/401/403/404.
- Limits: max 5 endpoints per supplier, up to 20 custom headers per endpoint.
- Event types:
  - `parcel.state.updated` — full parcel in `data`, with new `state`.
  - `parcel.state.situation.created` — `situation`, `lastStateSituationId`, `state`, full parcel.
  - `parcel.isReturn.updated` — updated `isReturn` flag, full parcel.
- Envelope: `{ "eventType": string, "occurredAt": ISO 8601 UTC, "data": ParcelWebhookDto }`. `data` includes `id`, `trackingNumber`, `externalId`, `state`, `situation`, `lastStateSituationId`, `lastStateUpdateAt`, `isReturn`, `productsDescription`, `deliveryAddress`, etc. Fields are omitted when null/empty/not applicable.
- Delivery: HTTPS POST, 2xx acknowledges, 4xx means do not retry, 5xx is retried by Svix. Events may arrive out of order; use `occurredAt` and the `svix-id` idempotency key.
- Signature headers: `svix-id`, `svix-timestamp` (Unix seconds), `svix-signature` (HMAC signature). Official manual verification algorithm:

  ```text
  signature = HMAC-SHA256(secret, "{svix-id}.{svix-timestamp}.{raw_body}")
  ```

  The documented Node example strips the `whsec_` prefix (`secret.split('_')[1]`), base64-encodes the HMAC digest, checks `|now - timestamp| <= 300` seconds, parses `svix-signature` as space-separated values (`v1`, then signature), and compares with a constant-time comparison. Use the raw request body, not a re-serialized object.

## Project decisions (integration constraints supplied with this task)

These are not from the public docs; they are explicit rules for this repository and are recorded here so the adapter can be built from this file alone.

- Credentials are exactly two form fields: API key (`X-Api-Key`) and tenant id (`X-Tenant`). The tenant id must be validated as a UUID before any API call. Credentials are stored only server-side in `carrier_credentials` through `set_carrier_credentials`; they are never returned to the browser or written to logs/errors. Mask any credential-like value in diagnostics.
- Use `X-Api-Key` + `X-Tenant` headers for every carrier request, including labels and webhook management, because those are the only credentials available and `X-Api-Key` is a documented global OpenAPI security scheme. Also send `Authorization: Bearer <same API key>`: the docs define both `apiKey` and `bearerAuth` schemes, and the previous working ZR Express integration sends both.
- Use the OpenAPI paths for hubs and webhook lists (`/hubs/search`, `/webhooks/endpoints`) and read the documented `isPickupPoint` property (while tolerating the prose's `IsPickupPoint` casing).
- All carrier Edge Functions verify Supabase JWT.
- Send and sync endpoints are limited to 30 requests per minute per store.
- Every external input is validated; invalid inputs return a short Arabic error message.
- API key/tenant rejection or "API access not activated" returns a clear Arabic message telling the merchant to contact ZR Express support.
- The official description field allows 2–250 characters, but this platform limits the product description to 100 characters: truncate to 100 (never below the documented minimum of 2). Replace every `|` in product names with `-`.
- Creating a parcel may return only an id: always fetch the parcel by id afterwards to obtain `trackingNumber` before saving the shipment.
- New parcels must reach `pret_a_expedier` ("Prêt à expédier" / `ReadyToDispatch`). Resolve the state id from the tenant's workflow response; do not hardcode a UUID.
- Addresses must use ZR territory ids: resolve the order's wilaya to a territory with `level: "wilaya"` and its commune to a territory with `level: "commune"` whose `parentId` is that wilaya id. When there is no match, return a merchant-selectable choice instead of guessing.
- Prefer webhooks for status updates. `carrier-sync` is only a manual fallback and must not poll aggressively.
- Status mapping uses only the states and situations shown above. Unknown state values remain `unknown` and the raw value is saved in `provider_status`/logs. `livre` maps to delivered; returned/cancelled situations do not change the local order to delivered and set `flags.return_pending = true`.
- 15 second request timeout and one retry on 5xx for carrier API calls.
