import { useEffect, useState } from "react";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { useRealtime } from "@/components/realtime-provider";
import { BRAND_NAME, BRAND_NAME_AR, wilayaLabel } from "@/lib/coddz";
import { GlobalSearch } from "@/components/global-search";
import { BrandMark } from "@/components/brand-logo";
import { HeaderTips } from "@/components/header-tips";
import { useNotifications } from "@/hooks/use-notifications";

type NavLabelKey =
  | "home"
  | "reports"
  | "orders"
  | "confirmation"
  | "customers"
  | "delivery"
  | "shipments"
  | "payouts"
  | "products"
  | "inventory"
  | "analytics"
  | "carriers"
  | "expenses"
  | "profitCalculator"
  | "wilayaHeatmap"
  | "team"
  | "integrations"
  | "settings"
  | "notifications";

type SectionLabelKey =
  | "sectionOperations"
  | "sectionShipping"
  | "sectionProducts"
  | "sectionAnalysis"
  | "sectionManagement";

interface NavItem {
  to: string;
  icon: string;
  labelKey: NavLabelKey;
  mobile?: boolean;
  /** Short label used only in the phone tab bar. */
  mobileLabelKey?: NavLabelKey;
}

interface NavGroup {
  key: string;
  labelKey: SectionLabelKey;
  items: readonly NavItem[];
}

// Flat order follows the Stitch compact icon rail (dashboard, orders,
// confirmation, delivery, payouts, inventory, analytics, team,
// integrations, settings); existing app pages that the rail design does
// not list (customers, shipments, products, expenses) stay interleaved
// in their logical spots so no route loses its navigation entry.
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: "operations",
    labelKey: "sectionOperations",
    items: [
      { to: "/dashboard", icon: "dashboard", labelKey: "home", mobile: true },
      { to: "/orders", icon: "receipt_long", labelKey: "orders", mobile: true },
      { to: "/confirmation", icon: "support_agent", labelKey: "confirmation" },
      { to: "/customers", icon: "people", labelKey: "customers" },
      { to: "/notifications", icon: "notifications", labelKey: "notifications" },
    ],
  },
  {
    key: "shipping",
    labelKey: "sectionShipping",
    items: [
      { to: "/delivery", icon: "local_shipping", labelKey: "delivery" },
      { to: "/shipments", icon: "package_2", labelKey: "shipments" },
      { to: "/payouts", icon: "account_balance_wallet", labelKey: "payouts" },
    ],
  },
  {
    key: "products",
    labelKey: "sectionProducts",
    items: [
      { to: "/products", icon: "shopping_bag", labelKey: "products", mobile: true },
      { to: "/inventory", icon: "inventory_2", labelKey: "inventory" },
    ],
  },
  {
    key: "analysis",
    labelKey: "sectionAnalysis",
    items: [
      {
        to: "/analytics",
        icon: "bar_chart",
        labelKey: "analytics",
        mobileLabelKey: "reports",
        mobile: true,
      },
      { to: "/carriers", icon: "leaderboard", labelKey: "carriers" },
      { to: "/profit-calculator", icon: "calculate", labelKey: "profitCalculator" },
      { to: "/wilaya-heatmap", icon: "map", labelKey: "wilayaHeatmap" },
      { to: "/expenses", icon: "receipt", labelKey: "expenses" },
    ],
  },
  {
    key: "management",
    labelKey: "sectionManagement",
    items: [
      { to: "/team", icon: "group", labelKey: "team" },
      { to: "/integrations", icon: "hub", labelKey: "integrations" },
      { to: "/settings", icon: "settings", labelKey: "settings" },
    ],
  },
];

export const NAV: readonly NavItem[] = NAV_GROUPS.flatMap((group) => [...group.items]);

interface ShellHeaderControls {
  liveBadge: React.ReactNode;
}

interface DashboardShellProps {
  children?: React.ReactNode;
  /** Overrides the store label shown at the top of the sidebar. */
  storeLabel?: string | undefined;
  /** Replaces the desktop header while keeping shared live/theme controls. */
  renderDesktopHeader?: (controls: ShellHeaderControls) => React.ReactNode;
  /** Optional unread notification count for the mobile header bell. */
  notificationCount?: number;
  /** Opens the notification center from the mobile header. */
  onNotificationsOpen?: () => void;
}

export function DashboardShell({
  children,
  storeLabel,
  renderDesktopHeader,
  notificationCount,
  onNotificationsOpen,
}: DashboardShellProps) {
  const { t, lang, setLang } = useLanguage();
  const { user, signOut, storeName, storeWilaya } = useAuth();
  const { status } = useRealtime();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const notifications = useNotifications();
  const resolvedNotificationCount = notificationCount ?? notifications.unreadCount;
  const handleNotificationsOpen = onNotificationsOpen ?? (() => navigate({ to: "/notifications" }));
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const drawerRef = useModalA11y<HTMLDivElement>(menuOpen, () => setMenuOpen(false));
  const moreRef = useModalA11y<HTMLDivElement>(moreOpen, () => setMoreOpen(false));
  const brand = lang === "ar" ? BRAND_NAME_AR : BRAND_NAME;
  const displayName = storeLabel ?? storeName ?? t.nav.yourStore;
  const displayWilaya = storeWilaya || brand;
  const wilayaBadge = (() => {
    const raw = (storeWilaya ?? "").trim();
    if (!raw) return "";
    // Already formatted ("16 - Alger") — restyle the separator to the
    // design's pill format ("16 · Alger").
    if (/^\d{1,2}\s*-\s*\S+/.test(raw)) return raw.replace(/\s*-\s*/, " · ");
    const code = /^\d{1,2}/.exec(raw)?.[0]?.padStart(2, "0");
    const name = wilayaLabel(raw, lang);
    return code && name ? `${code} · ${name}` : name || raw;
  })();

  const labelFor = (item: NavItem) => t.nav[item.labelKey];
  const mobileLabelFor = (item: NavItem) => t.nav[item.mobileLabelKey ?? item.labelKey];

  // The orders page owns the create-order dialog. Tag its button so the
  // shell's floating action can open it without changing that page.
  useEffect(() => {
    if (pathname !== "/orders") return;
    const trigger = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
      (button) => button.textContent?.trim() === t.orders.newOrder,
    );
    if (!trigger) return;
    trigger.setAttribute("data-create-order-trigger", "1");
    return () => trigger.removeAttribute("data-create-order-trigger");
  }, [pathname, t.orders.newOrder]);

  const handleNewOrder = () => {
    if (pathname === "/orders") {
      const trigger = document.querySelector<HTMLButtonElement>('[data-create-order-trigger="1"]');
      if (trigger) {
        trigger.click();
        return;
      }
    }
    navigate({ to: "/orders" });
  };

  const liveLabel =
    status === "live" ? t.nav.live : status === "reconnecting" ? t.nav.reconnecting : t.nav.offline;
  const dotClass =
    status === "live" ? "bg-accent" : status === "reconnecting" ? "bg-warning" : "bg-outline";

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    setMenuOpen(false);
    setMoreOpen(false);
    await signOut();
  };

  const NavLinks = ({
    onNavigate,
    only,
    label,
  }: {
    onNavigate?: () => void;
    only?: "mobile" | "other";
    label?: string;
  }) => {
    const isVisible = (item: NavItem) =>
      only === "mobile" ? Boolean(item.mobile) : only === "other" ? !item.mobile : true;

    return (
      <nav aria-label={label ?? t.nav.home} className="flex flex-col gap-gutter-xs">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter(isVisible);
          if (!items.length) return null;
          return (
            <div key={group.key} className="flex flex-col gap-gutter-xs">
              <p className="px-3.5 pb-0.5 pt-2 font-body text-label-sm text-on-surface-variant">
                {t.nav[group.labelKey]}
              </p>
              {items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className="flex items-center gap-gutter-md rounded-md px-3.5 py-2.5 text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low"
                  activeProps={{
                    className:
                      "bg-accent-container text-on-accent-container font-headline text-label-lg",
                  }}
                >
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  <span className="font-body text-body-md">{labelFor(item)}</span>
                </Link>
              ))}
            </div>
          );
        })}
      </nav>
    );
  };

  // Compact icon rail (Stitch dashboard design): the design's destination
  // order with Settings pinned to the foot. Every NAV destination is in
  // the rail (including inventory, carriers, profit calculator, heatmap
  // and expenses, which the original 13-item design left to the drawer);
  // the compact-rail media query in styles.css keeps them all visible on
  // short viewports.
  const railOrder = [
    "/dashboard",
    "/orders",
    "/confirmation",
    "/customers",
    "/notifications",
    "/delivery",
    "/shipments",
    "/payouts",
    "/products",
    "/inventory",
    "/analytics",
    "/carriers",
    "/profit-calculator",
    "/wilaya-heatmap",
    "/expenses",
    "/integrations",
    "/team",
  ] as const;
  const railItems = railOrder
    .map((to) => NAV.find((item) => item.to === to))
    .filter((item): item is NavItem => Boolean(item));
  const settingsItem = NAV.find((item) => item.to === "/settings");
  // Icon set from the Apple sidebar design (desktop rail only; the mobile
  // drawer and bottom bar keep the NAV icons).
  const railIcons: Partial<Record<string, string>> = {
    "/dashboard": "home",
    "/orders": "inventory_2",
    "/confirmation": "call",
    "/customers": "group",
    "/team": "badge",
    // Orders already uses inventory_2 in the rail (per the design), so the
    // Inventory page gets the sibling box glyph to tell them apart.
    "/inventory": "inventory",
  };
  const renderItem = (item: NavItem, pinned = false) => {
    const active = pathname === item.to;
    return (
      <Link
        key={item.to}
        to={item.to}
        title={labelFor(item)}
        aria-current={active ? "page" : undefined}
        className={`${
          active
            ? "flex flex-col items-center gap-1 rounded-2xl bg-[#064E3B] px-1 py-2.5 text-white shadow-sm transition-all duration-200"
            : "flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-on-surface-variant transition-all duration-200 hover:bg-surface-container-low hover:text-on-surface"
        } cod-rail-item ${pinned ? "mt-auto w-full" : "w-full"}`}
      >
        <span
          className={`material-symbols-outlined ${active ? "text-[20px]" : "text-[19px]"}`}
          style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          {railIcons[item.to] ?? item.icon}
        </span>
        <span
          className={
            active
              ? "text-center font-body text-[10px] font-semibold leading-tight"
              : "text-center font-body text-[10px] font-medium leading-tight"
          }
        >
          {labelFor(item)}
        </span>
      </Link>
    );
  };
  const RailLinks = () => (
    <nav aria-label={t.nav.home} className="cod-rail-nav flex w-full flex-col items-center gap-1">
      {railItems.map((item) => renderItem(item))}
    </nav>
  );

  // Rendered outside the rail's scroll area so Settings stays pinned to the
  // foot of the rail even when the destinations overflow the viewport height.
  const SettingsRailLink = () => (settingsItem ? renderItem(settingsItem, true) : null);

  const LiveBadge = ({ compact = false }: { compact?: boolean }) => (
    <span
      className={`${compact ? "hidden sm:inline-flex" : "inline-flex"} items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] ${
        status === "live"
          ? "border border-[#10B981]/25 bg-[#ECFDF5] font-semibold text-[#065F46]"
          : "bg-surface-container-low text-on-surface-variant"
      }`}
    >
      {status === "live" ? (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75"
            style={{ animationDuration: "1.8s" }}
          />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#047857]" />
        </span>
      ) : (
        <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
      )}
      <span className="hidden lg:inline">{liveLabel}</span>
    </span>
  );

  const LanguageSelect = () => (
    <span className="relative inline-flex min-w-0 items-center">
      <select
        value={lang}
        onChange={(event) => setLang(event.target.value as "ar" | "fr" | "en")}
        aria-label="Language"
        className="appearance-none rounded-full border border-black/[0.06] bg-surface-container-low py-1.5 ps-3.5 pe-8 text-[12px] font-semibold text-on-surface transition-colors hover:bg-surface-container focus:outline-none min-w-0 max-w-full"
      >
        <option value="ar">{t.common.languageArabic}</option>
        <option value="fr">{t.common.languageFrench}</option>
        <option value="en">{t.common.languageEnglish}</option>
      </select>
      <span
        className="material-symbols-outlined pointer-events-none absolute end-2.5 text-[15px] text-on-surface-variant"
        aria-hidden="true"
      >
        expand_more
      </span>
    </span>
  );

  const UserCard = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="relative">
      <button
        type="button"
        onClick={() => setUserMenuOpen((open) => !open)}
        className="flex w-full items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-3 text-start"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-headline text-label-md text-on-primary">
          {(user?.email?.[0] ?? t.common.unknownInitial).toUpperCase()}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-headline text-label-md text-on-surface">
            {user?.email ?? t.nav.yourStore}
          </span>
          <span className="font-body text-label-sm text-on-surface-variant">{brand}</span>
        </span>
        <span className="material-symbols-outlined ms-auto text-[18px] text-on-surface-variant">
          {userMenuOpen ? "expand_less" : "expand_more"}
        </span>
      </button>
      {userMenuOpen && (
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            void handleSignOut();
          }}
          className="absolute bottom-full start-0 mb-2 flex w-full items-center gap-2 rounded-md border cod-glass px-3 py-2 font-body text-body-md text-on-surface transition-colors hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[18px]">logout</span>
          {t.nav.signOut}
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7] font-body text-on-surface">
      <div className="grid w-full grid-cols-1 lg:grid-cols-[96px_minmax(0,1fr)]">
        {/* Desktop sidebar: Stitch compact icon rail */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] flex-col border-e border-black/[0.06] bg-white/95 px-2 py-4 lg:col-start-1 lg:row-start-2 lg:flex">
          <div className="min-h-0 w-full flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <RailLinks />
          </div>
          <div className="w-full pt-1">
            <SettingsRailLink />
          </div>
        </aside>

        <div className="flex min-w-0 flex-col lg:col-start-2 lg:row-start-2">
          {/* Mobile header: title row + compact search, both sticky */}
          <header
            data-mobile-header
            className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/85 px-page-margin pb-2.5 pt-3 backdrop-blur-xl md:hidden me-[calc(-1*(100vw_-_100%))]"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex min-w-0 flex-1 items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label={t.nav.more}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border cod-glass text-on-surface"
                >
                  <span className="material-symbols-outlined text-[20px]">menu</span>
                </button>
                <div className="flex min-w-0 flex-1 flex-col">
                  <HeaderTips className="font-headline text-title-md text-on-surface" />
                  <span className="truncate font-body text-label-md text-on-surface-variant">
                    {displayName}
                  </span>
                  {!storeLabel && (
                    <span className="truncate font-body text-label-sm text-on-surface-variant">
                      {brand} • {displayWilaya}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleNotificationsOpen}
                  aria-label={t.dashboard.morning.notifications}
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border cod-glass text-on-surface"
                >
                  <span className="material-symbols-outlined text-[20px]">notifications</span>
                  {resolvedNotificationCount > 0 && (
                    <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1 font-body text-label-sm font-bold text-white tabular-nums">
                      {resolvedNotificationCount}
                    </span>
                  )}
                </button>
                <LiveBadge compact />
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label={t.nav.signOut}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border cod-glass text-on-surface"
                >
                  <span className="material-symbols-outlined text-[20px]">logout</span>
                </button>
              </div>
            </div>
            <div className="mt-2.5">
              <GlobalSearch compact />
            </div>
          </header>

          {/* Desktop header. The me-[calc(-1*(100vw-100%))] utility on the
              headers extends their background across the scrollbar gutter
              (scrollbar-gutter: stable in styles.css), so no empty strip
              shows between the header edge and the scrollbar. */}
          {renderDesktopHeader ? (
            <header className="sticky top-0 z-40 hidden h-16 border-b border-black/[0.06] bg-white/85 px-5 backdrop-blur-xl lg:col-span-2 lg:row-start-1 md:block me-[calc(-1*(100vw_-_100%))]">
              {renderDesktopHeader({
                liveBadge: <LiveBadge />,
              })}
            </header>
          ) : (
            <header className="sticky top-0 z-40 hidden h-16 items-center justify-between gap-4 border-b border-black/[0.06] bg-white/85 px-5 backdrop-blur-xl lg:col-span-2 lg:row-start-1 md:flex me-[calc(-1*(100vw_-_100%))]">
              <div className="flex min-w-0 items-center gap-4">
                <Link to="/dashboard" aria-label={brand} className="shrink-0">
                  <BrandMark size={32} />
                </Link>
                <div className="h-5 w-px bg-black/[0.08]" aria-hidden="true" />
                <div className="flex min-w-0 flex-col">
                  <span className="hidden lg:block">
                    <HeaderTips className="text-[11px] text-on-surface-variant" />
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="truncate font-headline text-[13px] font-bold text-on-surface">
                      {displayName}
                    </span>
                    {storeWilaya ? (
                      <span className="shrink-0 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#065F46]">
                        {wilayaBadge}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="min-w-0 w-full max-w-[220px] flex-1 lg:max-w-[380px]">
                <GlobalSearch />
              </div>
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleNotificationsOpen}
                  aria-label={t.dashboard.morning.notifications}
                  className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface transition-colors hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined text-[19px]">notifications</span>
                  {resolvedNotificationCount > 0 && (
                    <span className="absolute -top-0.5 -end-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white tabular-nums">
                      {resolvedNotificationCount}
                    </span>
                  )}
                </button>
                <LiveBadge />
                <LanguageSelect />
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label={t.nav.signOut}
                  title={t.nav.signOut}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  <span className="material-symbols-outlined text-[15px] text-on-surface-variant">
                    logout
                  </span>
                  <span className="hidden xl:inline">{t.nav.signOut}</span>
                </button>
              </div>
            </header>
          )}

          {status !== "live" && (
            <div
              role="status"
              aria-live="polite"
              className={`mx-4 mt-4 flex items-center gap-2 rounded-md border px-3 py-2 font-body text-body-sm lg:mx-6 ${
                status === "offline"
                  ? "border-error/20 bg-error-container text-on-error-container"
                  : "border-warning/20 bg-warning-container text-on-warning-container"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {status === "offline" ? "cloud_off" : "sync"}
              </span>
              <span>
                {status === "offline" ? t.realtime.offlineBanner : t.realtime.reconnectingBanner}
              </span>
            </div>
          )}

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 pb-36 outline-none sm:px-6 lg:p-6 lg:pb-6"
          >
            {children}
          </main>
        </div>
      </div>

      {/* Floating new-order action, just above the tab bar */}
      <button
        type="button"
        data-mobile-new-order
        onClick={handleNewOrder}
        aria-label={t.orders.newOrder}
        className="fixed bottom-[84px] end-4 z-30 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 font-headline text-label-md text-on-primary shadow-lg transition-transform duration-state-change hover:scale-[1.02] active:scale-95 lg:hidden"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          add
        </span>
        <span>{t.orders.newOrder}</span>
      </button>

      {/* Mobile bottom tab bar: four primary destinations */}
      <nav
        data-mobile-bottom-nav
        aria-label={t.nav.bottomNav}
        className="fixed bottom-0 inset-x-0 z-30 grid w-full grid-cols-5 gap-1 border-t border-black/[0.06] bg-white/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl pt-2 lg:hidden"
      >
        {NAV.filter((item) => item.mobile).map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              data-mobile-tab
              data-active={active ? "true" : undefined}
              aria-current={active ? "page" : undefined}
              className="relative flex flex-col items-center justify-center gap-1 rounded-md py-1.5 text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low"
            >
              {active && (
                <span
                  data-mobile-tab-indicator
                  className="absolute inset-x-3 -top-2 h-0.5 rounded-full bg-primary"
                />
              )}
              <span
                className={`material-symbols-outlined text-[22px] ${active ? "text-primary" : ""}`}
                style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                {item.icon}
              </span>
              <span className={`font-headline text-label-sm ${active ? "text-primary" : ""}`}>
                {mobileLabelFor(item)}
              </span>
            </Link>
          );
        })}
        <button
          type="button"
          data-mobile-tab="more"
          onClick={() => setMoreOpen(true)}
          className="relative flex flex-col items-center justify-center gap-1 rounded-md py-1.5 text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low"
          aria-label={t.nav.more}
          aria-expanded={moreOpen}
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            menu
          </span>
          <span className="font-headline text-label-sm">{t.nav.more}</span>
        </button>
      </nav>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/30"
          />
          <div
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={t.nav.home}
            className={`absolute inset-y-0 flex w-72 max-w-[85%] flex-col gap-gutter-md bg-surface p-5 shadow-2xl ${
              lang === "ar" ? "right-0 border-l" : "left-0 border-r"
            }`}
          >
            <div className="flex shrink-0 items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <BrandMark size={36} />
                <span className="font-headline text-title-md">{brand}</span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t.common.close}
                className="inline-flex h-11 w-11 items-center justify-center rounded-md text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <NavLinks onNavigate={() => setMenuOpen(false)} />
            </div>
            <div className="flex shrink-0 flex-col gap-gutter-md border-t border-outline-variant pt-4">
              <LanguageSelect />
              <UserCard onNavigate={() => setMenuOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile "more" sheet: every page not pinned to the tab bar */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/30"
          />
          <div
            ref={moreRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={t.nav.more}
            className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-2xl border-t border-outline-variant bg-surface px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-outline-variant" />
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-on-surface">{t.nav.more}</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t.common.close}
                className="inline-flex h-11 w-11 items-center justify-center rounded-md text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </header>
            <div className="mt-3">
              <NavLinks only="other" label={t.nav.more} onNavigate={() => setMoreOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
