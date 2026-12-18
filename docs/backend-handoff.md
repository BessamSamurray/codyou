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

A service-role key was previously exposed in conversation history.

Required:

1. Rotate the Supabase service-role key in the Supabase dashboard.
2. Update the `SUPABASE_SERVICE_ROLE_KEY` secret for every deployed edge function:
   - `airtable-sync`, `airtable-connect`
   - `carrier-connect`, `carrier-sync`, `carrier-cancel`, `carrier-send-order`, `carrier-locations`, `carrier-webhook`
   - `daily-summary`
   - `ingest-order`, `ingest-woocommerce`, `ingest-shopify`
3. Update Lovable server environment variables if the SSR client uses the key (`src/integrations/supabase/client.server.ts`).
4. Re-schedule the `airtable-autosync` cron job after rotation; the old schedule may be using the revoked key.
5. Confirm no secret value is committed anywhere in this repo.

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

## 5. Email delivery

See `docs/email-confirmation.md`. Supabase SMTP, the hosted confirmation template, and the Site URL must be configured in the hosted project; repository changes alone do not activate them.

## Verification checklist

- [ ] `daily-summary` deployed and one real send succeeds.
- [ ] Cron scheduled with `Africa/Algiers`.
- [ ] Auto-sync badge shows real latest status without broad RLS access.
- [ ] Old service-role key revoked; every function and server env updated.
- [ ] `airtable-autosync` cron re-created with the rotated key.
- [ ] `customer_notes` table and policies created; UI wired afterwards.
- [ ] Confirmation email sent and verified from a real inbox.
