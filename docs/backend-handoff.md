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
   - `SUPABASE_SERVICE_ROLE_KEY`
2. Deploy the `daily-summary` function.
3. Approve a WhatsApp Cloud API template that permits the summary text sent by `sendWhatsApp`, or confirm that a plain-text session message is allowed for the recipient. The function currently sends `type: "text"`, not a template message; a 24-hour session window applies.
4. Schedule the nightly cron in Lovable/Supabase. The function already accepts the internal `{ all: true }` payload when called with the service-role key. Use `Africa/Algiers` as the timezone.
5. Verify one real send to a owned test number and check `integrations` row `type = 'daily-summary'` for `lastSentDate`/`lastResult`.

Frontend behavior until this is configured: the settings screen shows the stored schedule and a clear “not configured” state; no fake success is shown.

## 2. Airtable auto-sync badge

The client-side badge reads a sync row that is currently hidden by RLS, so it can show “no sync runs yet” even when runs exist.

Required in Lovable:

1. Confirm the `integrations` row for `type = 'airtable'` is writable by the store owner/manager.
2. Expose a small server-side query (RPC or view) that returns the latest sync status for the caller's store, respecting existing `private.*` store-role helpers.
3. Point the integrations screen at that endpoint instead of relying on a direct client read.

Do not loosen RLS to let every authenticated user read all sync rows.

## 3. Rotate the exposed service-role key

A service-role key was previously exposed in conversation history. Rotating it still requires the Supabase dashboard; it cannot be done from this repository.

Required:

1. Rotate the Supabase service-role key in the Supabase dashboard.
2. Update the project secret `SUPABASE_SERVICE_ROLE_KEY` (`supabase secrets set` or Lovable Secrets). Project secrets are shared by every edge function, covering the currently deployed ones: `airtable-connect`, `airtable-sync`, `carrier-cancel`, `carrier-connect`, `carrier-locations`, `carrier-send-order`, `carrier-sync`, `carrier-webhook`, `daily-summary`, `ingest-order`, `ingest-shopify`, `ingest-woocommerce`, `marketplace-sync`, `send-push`.
3. Update Lovable server environment variables if the SSR client uses the key (`src/integrations/supabase/client.server.ts`).
4. Re-schedule the `airtable-autosync` cron job after rotation; the old schedule may be using the revoked key.
5. Confirm no secret value is committed anywhere in this repo. `.env` is no longer tracked (only `.env.example` is); the formerly committed `.env` held just the publishable key and project URL, which are browser-safe, but its history entries should not be reused as a place for secrets.

## 4. Customer notes table

The customer notes UI is waiting on a `customer_notes` table.

Required schema concept:

- `id` (uuid, primary key)
- `store_id` (uuid, references stores)
- `customer_id` (uuid or stable phone/email key, depending on the chosen customer identity)
- `author_id` (uuid, references auth users)
- `body` (text)
- `created_at` / `updated_at` (timestamptz)

Required policies:

- Every store member can read notes for their own store via the existing `private.*` helpers.
- `owner`/`manager`/`agent` can insert notes.
- Authors can edit/delete their own notes; `owner`/`manager` can manage all notes for the store.

After the table exists, wire the UI to it from the customers route. Keep the frontend currently disabled/empty until then.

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

## Verification checklist

- [ ] `team_invites_acceptance` migration applied; `my_pending_invites`, `accept_team_invite`, `decline_team_invite`, `store_members` callable by signed-in users.
- [ ] Invitee sees the offer card, accepts, and lands on the inviting store's dashboard as their assigned role.
- [ ] `daily-summary` deployed and one real send succeeds.
- [ ] Cron scheduled with `Africa/Algiers`.
- [ ] Auto-sync badge shows real latest status without broad RLS access.
- [ ] Old service-role key revoked; every function and server env updated.
- [ ] `airtable-autosync` cron re-created with the rotated key.
- [ ] `customer_notes` table and policies created; UI wired afterwards.
- [ ] Confirmation email sent and verified from a real inbox.
- [ ] Push notifications enabled in a real browser and one `send-push` call delivered.
