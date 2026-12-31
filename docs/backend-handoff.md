# Backend handoff for Lovable

This file lists backend work that **must be done in Lovable/Supabase**, not by hand-editing this repository. The frontend already handles these features gracefully; nothing below is a blocker for shipping UI changes.

Do **not** add or edit `supabase/migrations/`, `supabase/config.toml`, generated Supabase types, or `src/routeTree.gen.ts` in a code editor. Put secrets in Lovable/Supabase Secrets, never in the repo.

## 1. Nightly WhatsApp daily summary

The browser UI and edge-function source are present:

- Settings UI: `src/routes/settings.tsx`
- Edge function: `supabase/functions/daily-summary/index.ts`
- Shared logic: `supabase/functions/_shared/daily-summary.ts`

Required in the hosted project:

1. Set Secrets on the `daily-summary` function:
   - `WHATSAPP_TOKEN`
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_GRAPH_VERSION` (optional, defaults to `v22.0`)
   - `WHATSAPP_TEMPLATE_NAME` (optional; when set, the summary is sent as an approved template message)
   - `WHATSAPP_TEMPLATE_LANG` (optional template language code; defaults to the merchant's summary language `ar`/`fr`/`en`)
   - `SUPABASE_SERVICE_ROLE_KEY`
2. Deploy the `daily-summary` function. Version 7, with WhatsApp template support, was deployed on 2026-12-25; redeploy after further source changes.
3. For reliable delivery outside the 24-hour session window, approve a WhatsApp Cloud API template whose body has one variable (`{{1}}`) for the summary text, then set `WHATSAPP_TEMPLATE_NAME` (and `WHATSAPP_TEMPLATE_LANG` if its code differs from the summary language). The function sends `type: "template"` with the full summary text as the single body parameter. When no template name is set it falls back to a plain-text session message, which the 24-hour window still limits.
4. Schedule the nightly cron in Lovable/Supabase. The function already accepts the internal `{ all: true }` payload when called with the service-role key. Use `Africa/Algiers` as the timezone.
5. Verify one real send to a owned test number and check `integrations` row `type = 'daily-summary'` for `lastSentDate`/`lastResult`.

Frontend behavior until this is configured: the settings screen shows the stored schedule and a clear “not configured” state; no fake success is shown.

## 2. Airtable auto-sync badge (implemented)

The integrations screen reads the newest Airtable sync through the security-definer RPC `public.latest_airtable_sync(p_store_id)`, added by `supabase/migrations/20261225010000_latest_airtable_sync.sql` and applied to the hosted project on 2026-12-25. The RPC requires the caller to hold `owner`/`manager` for the store via `private.has_store_role`, and returns only `status`, `message`, and `created_at` for the latest `airtable`/`sync` row. It does not loosen RLS or expose `carrier_logs` broadly.

Remaining hosted check:

1. Confirm an owner/manager sees the real latest sync after a manual run or the 10-minute auto-sync, and that agents/stock keepers cannot call the RPC.

Do not loosen RLS to let every authenticated user read all sync rows; the existing owner/manager select policy on `carrier_logs` stays the source of truth.

## 5. Scheduled parcel status sync (implemented)

The `carrier-sync` edge function now supports an internal bulk mode triggered by `{ all: true }` + service-role Bearer token. It queries shipments that are not `delivered`, `returned`, or `canceled` (and have a `provider_id`), groups them by store + carrier, and syncs each in small batches (10 at a time, 200ms delay) using `applyStatusUpdate`. Errors are logged per store and never stop the run.

Required in the hosted project:
1. Deploy the `carrier-sync` function (source updated 2026-12-29).
2. Schedule a pg_cron job every 30 minutes:
   ```sql
   SELECT cron.schedule(
     'carrier-status-sync',
     '*/30 * * * *',
     $$SELECT net.http_post(
       url := 'https://lxfgczdincyjtmfpyecm.supabase.co/functions/v1/carrier-sync',
       headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')),
       body := '{"all":true}'::jsonb
     )$$
   );
   ```
   Use `Africa/Algiers` timezone. The function accepts only the service-role key in bulk mode.
3. Verify one run returns `{ all: true, stores, shipments, synced, failed, errors }` and check `carrier_logs` for per-store entries.

A service-role key was previously exposed in conversation history. Rotating it still requires the Supabase dashboard; it cannot be done from this repository.

Required:

1. Rotate the Supabase service-role key in the Supabase dashboard.
2. Update the project secret `SUPABASE_SERVICE_ROLE_KEY` (`supabase secrets set` or Lovable Secrets). Project secrets are shared by every edge function, covering the currently deployed ones: `airtable-connect`, `airtable-sync`, `carrier-cancel`, `carrier-connect`, `carrier-locations`, `carrier-send-order`, `carrier-sync`, `carrier-webhook`, `daily-summary`, `ingest-order`, `ingest-shopify`, `ingest-woocommerce`, `marketplace-sync`, `send-push`.
3. Update Lovable server environment variables if the SSR client uses the key (`src/integrations/supabase/client.server.ts`).
4. Re-schedule the `airtable-autosync` cron job after rotation; the old schedule may be using the revoked key.
5. Confirm no secret value is committed anywhere in this repo. `.env` holds only the project URL and publishable key, which are browser-safe and required by Lovable's hosted build (removing it left production without Supabase config); never put the service-role key or other secrets in `.env` or any tracked file. Other env files are untracked; only `.env.example` is also committed.

## 4. Customer notes (wired to the hosted table)

The hosted project already contains `public.customer_notes` with `id`, `store_id`, `customer_phone`, `author_id`, `body`, `created_at`, and `updated_at`, plus store-scoped RLS policies:

- Any store member can read notes for their own store via `private.is_store_member(store_id)`.
- `owner`/`manager`/`agent` can insert notes when `author_id = auth.uid()`.
- Authors can edit/delete their own notes; `owner`/`manager` can manage all notes for the store.

The customers profile drawer now loads, adds, edits, and deletes notes keyed by the customer's canonical phone. The UI hides the composer for stock keepers and allows owners/managers to manage every note. `updated_at` is set by the client on edit because the table currently has no `updated_at` trigger.

Remaining hosted check:

1. Add, edit, and delete a note in a real signed-in session as an owner/agent and verify RLS rejects a stock keeper insert.

The table and policies are Lovable-managed and do not have a matching file in `supabase/migrations/`; keep them intact in the hosted project.

## 5. Team invitation acceptance RPCs

Team invites could be created but never accepted: an invitee is not yet a store member, so RLS on `team_invites` and `user_roles` hides the invite and blocks the role insert, and `profiles` only exposes the caller's own row so the team page cannot show other members.

A migration was added to the repo (with explicit approval, as an exception to the Lovable-managed schema rule):

- `supabase/migrations/20261225000000_team_invites_acceptance.sql`
- Security-definer functions, executable only by `authenticated` / `service_role`:
  - `my_pending_invites()` — pending invites whose e-mail matches the caller's JWT e-mail (case-insensitive).
  - `accept_team_invite(p_invite_id)` — verifies caller e-mail + pending status + non-owner role, inserts `user_roles` (`ON CONFLICT DO NOTHING`), marks the invite accepted, returns the `store_id`.
  - `decline_team_invite(p_invite_id)` — deletes the caller's own pending invite.
  - `store_members(p_store_id)` — member directory (owner from `stores.owner_id` plus `user_roles` rows, with display name and e-mail) visible only when `private.is_store_member(p_store_id)` is true.

Required in Lovable/Supabase:

1. Apply the migration to the hosted database (Lovable applies `supabase/migrations/` on the connected branch; otherwise run it in the Supabase SQL editor).
2. Regenerate `src/integrations/supabase/types.ts` after applying so the RPCs are typed.
3. Verify the RLS policies on `team_invites` and `user_roles` still match the migration's assumptions (`team_invites_manager_*`, `user_roles_manager_*`, `profiles` self-only select).

Frontend behavior until this is applied: the invite dialog still creates invites, but the invitee sees no offer card and pending members never become active. The team page falls back to reading `user_roles` rows without names/e-mails while `store_members` is unavailable.

Note: an invitee who already owns an onboarded store keeps their own store active after accepting; multi-store switching is not implemented yet.

## 6. Web push notifications

Web push is wired end to end:

- `supabase/migrations/20261222223000_push_subscriptions.sql` creates the `push_subscriptions` table with store-scoped RLS (members read, owner/manager insert/update/delete).
- `supabase/functions/send-push/index.ts` sends an `aes128gcm` (RFC 8291) payload with a per-endpoint VAPID (RFC 8292) JWT via `supabase/functions/_shared/webpush.ts`. Owners may notify their store; managers a store they belong to.
- `src/lib/push.ts` subscribes the browser using the raw P-256 VAPID public key and re-subscribes automatically when the browser holds a subscription for a different key.
- VAPID secrets live in Supabase Secrets: `VAPID_PRIVATE_KEY` (base64url PKCS#8 P-256), `VAPID_PUBLIC_KEY` (base64url raw 65-byte public key), `VAPID_SUBJECT` (`mailto:` or `https:` URI). The public key must match the constant in `src/lib/push.ts`.

Rotating the VAPID key pair requires updating the Supabase secrets and the client constant together; existing browser subscriptions become unusable, so re-run `supabase functions deploy send-push` and users must re-enable notifications.

Required in Lovable/Supabase (already applied on the hosted project):

1. Keep the `push_subscriptions` migration applied.
2. Keep the VAPID secrets set on the project.
3. Deploy `send-push` after any change to `supabase/functions/send-push/` or `_shared/webpush.ts`.
4. Verify from a real browser: enable notifications in Settings, insert a subscription row, and invoke `send-push` with the user's JWT.

## 7. Email delivery

See `docs/email-confirmation.md`. Supabase SMTP, the hosted confirmation template, and the Site URL must be configured in the hosted project; repository changes alone do not activate them.

## 8. Demo policies

The first migration created `products_demo` and `orders_demo` policies for anonymous sample rows; `20261123173313` replaced them with `*_anon_demo` and `20261124123513` drops them and revokes anonymous access to `products` and `orders`. On 2026-12-25 `pg_policies` in the hosted project contained no policy matching `%demo%`. Keep it that way when adding tables.

## 9. Wilaya map (local SVG)

`/wilaya-heatmap` renders `src/components/algeria-wilaya-map.tsx`, which draws the wilaya boundaries from the local SVG data in `src/lib/algeria-wilayas-svg.ts` (derived from `algeria-map-ts`, MIT). Algeria has 69 wilayas since November 2025 (11 new provinces, codes 59–69, added to `WILAYAS` in `src/lib/coddz.ts`); the local SVG boundary set still covers the original 58, so the 11 new wilayas appear in the ranked lists with their data but have no polygon on the map yet — add their shapes to `algeria-wilayas-svg.ts` when official 69-wilaya geojson is available. Each drawn wilaya is colored by the selected metric and shows its order count; hovering or tapping a wilaya opens its breakdown. It needs no Mapbox token or network map tiles, so production builds no longer depend on `VITE_MAPBOX_TOKEN` or the `public-config` edge function.

The old `public-config` function may still be deployed in Supabase and `MAPBOX_PUBLIC_TOKEN` may still be set; both are now unused and can be removed from the hosted project. Do not commit any Mapbox token to `.env`.

## Verification checklist

- [ ] `team_invites_acceptance` migration applied; `my_pending_invites`, `accept_team_invite`, `decline_team_invite`, `store_members` callable by signed-in users.
- [ ] Invitee sees the offer card, accepts, and lands on the inviting store's dashboard as their assigned role.
- [x] `daily-summary` v7 deployed with WhatsApp template support.
- [ ] One real `daily-summary` send succeeds (needs secrets and an approved template).
- [ ] Cron scheduled with `Africa/Algiers`.
- [x] `latest_airtable_sync` migration applied; integrations badge reads the RPC instead of `carrier_logs` directly.
- [ ] Badge shows the real latest sync for a signed-in owner/manager.
- [ ] Old service-role key revoked; every function and server env updated.
- [ ] `airtable-autosync` cron re-created with the rotated key.
- [x] `customer_notes` table and policies present in the hosted project; customers profile UI wired.
- [ ] Customer note add/edit/delete verified in a real signed-in session.
- [x] No `*_demo` policies remain in the hosted project (`pg_policies` checked 2026-12-25).
- [ ] Confirmation email sent and verified from a real inbox.
- [ ] Push notifications enabled in a real browser and one `send-push` call delivered.
- [x] Wilaya map renders the 58 local SVG boundaries (69 wilayas in data/lists); no Mapbox token needed.
- [ ] Wilaya map verified in a real signed-in session on production (counts, hover/selection, metric switch).
