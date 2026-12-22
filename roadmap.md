# CODDZ — first phase

- [x] Arabic-first design system and language switching
- [x] Public landing page
- [x] Dashboard layout and overview
- [x] Orders filters, details, creation and status changes with sample data
- [x] Products listing and create/edit forms with sample data
- [x] Authentication, merchant profiles and tenant persistence — profiles confirmed
- [x] Browser verification and rule tests

# Schema synchronization

- [x] Confirm store wilaya and delivery-company owner-only access
- [x] Save signup store name and wilaya in the merchant trigger
- [x] Add and backfill order integration columns with external-order uniqueness
- [x] Regenerate types and verify the schema rules

# Full merchant dashboard schema

- [x] Extend `products` and `orders` with real columns, backfill, and auto-generated per-store order numbers
- [x] Add `order_items`, `order_events`, `stock_movements` (with shipped/returned stock triggers), `shipments`, `ad_spend`, `expenses`, `blacklist`, and `team_invites`
- [x] Apply role-based store RLS (`owner`, `manager`, `agent`, `stock_keeper`) via `private.*` helpers and fix security linter warnings
- [x] Enable Realtime (`REPLICA IDENTITY FULL`) on `orders`, `order_events`, `products`, `shipments`, and `stock_movements`
- [x] Add `get_dashboard_stats` function and regenerate Supabase TypeScript types

# Confirmation email design

- [x] Adapt uploaded design to Arabic RTL signup confirmation HTML with dynamic verification links and hosted PNG logo
- [ ] Restore the two Stitch illustrations — awaiting direct image uploads because their URLs require Google sign-in
- [ ] Activate template and verify real confirmation delivery — awaiting Supabase SMTP setup confirmation and hosted Auth template access

# Stock adjustment safety

- [x] Adapt and apply the uploaded SQL using existing store permissions and atomic stock history
- [x] Verify negative-stock rejection, quantity synchronization, and single-entry history with regression tests
- [x] Adapt order shipping/returns while preventing duplicate deductions and limiting restocks to prior deductions
- [x] Verify aggregated shipping, repeated status changes, exact returns, and restock refusal with regression tests
- [ ] Verify signed-in inventory and order-status adjustments — blocked by external Supabase session access

# Courier function deployment

- [x] Extend carrier constraint and credential RPC to accept all four dzship couriers without changing permissions
- [x] Deploy all nine courier and intake functions with shared dependencies
- [x] Confirm production-origin CORS on all nine deployed functions and pass 82 courier/intake/credential regression tests
- [ ] Verify an authenticated sandbox courier connection — blocked by external Supabase session access
