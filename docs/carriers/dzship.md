# dzship (aggregator) — Ecom Delivery, OSEN, Terminal Delivery, Zimou

Source of truth for the four dzship-backed carriers. Everything below comes
from the official dzship documentation (freeship.dzbuild.com, fetched
2026-12-08): the couriers index, the Osen Express and Terminal Delivery
guides, the endpoints reference and the canonical statuses page.

One HTTP API serves 101 Algerian couriers. You select a courier by its
`courier` key and send **that courier's own dashboard credentials** with each
request. dzship stores nothing; in this app the credentials live server-side
in `carrier_credentials` and are loaded via `loadCarrierContext`.

- Base URL: `https://freeship.dzbuild.com`
- Auth to dzship itself: none (no signup, no API key).

## Couriers registered in this project

| Our key            | dzship `courier`   | Display name          | Credentials             | Notes                                                                                                                                                                                                                    |
| ------------------ | ------------------ | --------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ecomdelivery`     | `ecomdelivery`     | Ecom Delivery         | `apiKey`, `apiToken`    | Label via own dashboard (API answers 422); desk routing by desk id; cancel supported                                                                                                                                     |
| `osenexpress`      | `osenexpress`      | OSEN Logistic         | `token` (starts `osn_`) | `codAmount` must be a multiple of 10 DZD (adapter rounds); create+validate in one step; no API cancel                                                                                                                    |
| `terminaldelivery` | `terminaldelivery` | Terminal One Delivery | `token`                 | Create returns two ids: `trackingNumber` = order id (the only key `/v1/track` accepts), `courierReference` = `TD-…` slip number (used for labels, customer-facing). Same customer twice in 24h is refused — do not retry |
| `zimou`            | `zimou`            | Zimou Express         | `token`                 | Desk routing by desk id                                                                                                                                                                                                  |

## Endpoints used

| Endpoint                               | Used for                                                                                        |
| -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `POST /v1/rates`                       | `testConnection` (validates credentials against the courier account) and order delivery pricing |
| `GET /v1/wilayas` + `GET /v1/communes` | `listTerritories` (wilaya ids are codes `1`–`58`; commune ids are `<code>:<nameFr>`)            |
| `POST /v1/desks`                       | `listHubs` (stop desks per wilaya; 422 → home delivery only)                                    |
| `POST /v1/orders`                      | `createParcel` (`reference` = our order number/idempotency handle)                              |
| `POST /v1/track`                       | `getParcel` (status by our stored `provider_id`)                                                |
| `POST /v1/label`                       | `generateLabel` (PDF base64 → data URL, or hosted URL). Terminal: send the `TD-` reference      |
| `POST /v1/cancel`                      | `cancelParcel` (proof-of-pre-collection only; 422/424 propagate as errors)                      |

Create body: `{ courier, credentials, order: { reference, recipient: { fullName, phone (05/06/07), wilayaCode, communeName (French spelling from /v1/communes), addressLine }, deliveryType: "home"|"stopdesk", stopDeskId?, productList, codAmount }`.

Create response: `{ trackingNumber, courierReference?, status, reference }`.
We store `provider_id = trackingNumber` (the `/v1/track` key) and, for
Terminal only, `tracking_number = courierReference` (the slip number).

## Rates

`POST /v1/rates` body: `{ courier, credentials, query: { toWilaya, deliveryType: "home"|"stopdesk", toCommune?, fromWilaya?, tier?, codAmount? } }`.
Response: `{ deliveryFee, returnFee?, codFee?, total, currency, deliveryType, estimatedDays? }`.
`deliveryFee` (DZD) is the order delivery price; `fromWilaya` is optional and
only sent when the connection settings define it. `POST /v1/rates` is also what
`testConnection` calls.

## Statuses

dzship returns one canonical vocabulary for every courier:
`created → pending_pickup → picked_up → in_transit → at_hub →
out_for_delivery → delivery_attempted → delivered`, plus `on_hold`,
`returned`, `return_in_transit`, `cancelled`, `lost`, `unknown`.
`mapStatus` passes the canonical status through as `providerStatus`, maps
`delivered` to a delivered order update, and flags
`returned`/`return_in_transit` as return-pending. Keep `rawStatus` visible
in support views (dzship may add `rawStatus`; unknown wordings map to
`unknown` — keep polling).

## Webhooks

dzship does not forward courier webhooks to us. `ensureWebhook` is a no-op
(empty secret/id); parcel status comes from the `carrier-sync` polling flow
via `/v1/track`. `verifyWebhook` always returns false and `parseWebhook`
always returns null for these couriers.

## Errors and limits

One envelope: `{ error: { code, message, fields? } }`. 400
`VALIDATION_ERROR`, 422 `NOT_SUPPORTED`, 424 `COURIER_ERROR` (courier
refusal — rejected token, unknown commune, duplicate), 429 rate limited.
Never surface dzship's raw message containing outbound URLs (upstream strips
these deliberately); our adapter maps codes to the existing safe Arabic
carrier messages. Fair-use limits include 200 orders/hour/IP and 60
tracking calls/minute/IP — reference endpoints are cacheable.
