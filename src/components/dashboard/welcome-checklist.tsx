import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { Illustration } from "@/components/illustration";
import type { Order, Product } from "@/lib/domain";
import { STATS_REFETCH_MS } from "./constants";

export function WelcomeChecklist({
  products,
  orders,
  hasOrders = orders.length > 0,
  ready = true,
}: {
  products: Product[];
  orders: Order[];
  hasOrders?: boolean;
  ready?: boolean;
}) {
  const { storeId, storeName, storeWilaya, storePhone } = useAuth();
  const { t } = useLanguage();

  const { data: carriers = [] } = useQuery({
    queryKey: ["store_carriers", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("store_delivery_companies")
        .select("company")
        .eq("store_id", storeId!);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: roles = [] } = useQuery({
    queryKey: ["user_roles", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("id")
        .eq("store_id", storeId!);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: shipments = [] } = useQuery({
    queryKey: ["store_shipments_count", storeId],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select("id")
        .eq("store_id", storeId!)
        .limit(1);
      if (error) throw error;
      return data ?? [];
    },
  });

  const dismissKey = `welcome_checklist_dismissed_${storeId ?? "default"}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(dismissKey) === "1";
    } catch {
      return false;
    }
  });

  const tasks = [
    {
      key: "profile",
      label: t.settings.basicData,
      done: Boolean(storeName && storeWilaya),
      to: "/settings",
    },
    {
      key: "product",
      label: t.dashboard.taskAddProduct,
      done: products.length > 0,
      to: "/products",
    },
    {
      key: "carrier",
      label: t.dashboard.taskConnectCarrier,
      done: carriers.length > 0,
      to: "/integrations",
    },
    { key: "order", label: t.dashboard.taskCreateOrder, done: hasOrders, to: "/orders" },
    {
      key: "shipment",
      label: t.dashboard.taskCreateShipment,
      done: shipments.length > 0,
      to: "/shipments",
    },
    { key: "team", label: t.dashboard.taskInviteTeam, done: roles.length > 1, to: "/team" },
  ];
  const doneCount = tasks.filter((task) => task.done).length;
  const allDone = doneCount === tasks.length;
  const showIllustration = !hasOrders;

  if (!ready || dismissed || allDone) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(dismissKey, "1");
    } catch {
      // Ignore storage errors (private mode / quota / unavailable).
    }
  };

  return (
    <section
      aria-label={t.dashboard.welcomeTasks}
      className="rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-5"
    >
      <div className="flex flex-col gap-gutter-lg sm:flex-row sm:items-start">
        {showIllustration && (
          <Illustration
            name="orders-empty"
            title={t.orders.emptyTitle}
            className="h-24 w-32 shrink-0 self-center sm:self-start"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-gutter-md">
            <div className="min-w-0">
              <p className="font-body text-label-sm text-on-surface-variant">
                {showIllustration ? t.dashboard.newMerchantTitle : t.dashboard.welcomeTasks}
              </p>
              <h2 className="mt-0.5 font-headline text-title-lg text-on-surface">
                {t.dashboard.welcomeTasks}
              </h2>
              <p className="mt-1 font-body text-body-md text-on-surface-variant">
                {showIllustration
                  ? t.dashboard.newMerchantHint
                  : t.dashboard.welcomeHint
                      .replace("{done}", String(doneCount))
                      .replace("{total}", String(tasks.length))}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              className="shrink-0 rounded-full p-1.5 text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-on-surface"
              aria-label={t.common.close}
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <div className="mt-4 flex items-center gap-gutter-sm">
            <div
              dir="ltr"
              role="progressbar"
              aria-label={t.dashboard.welcomeTasks}
              aria-valuenow={doneCount}
              aria-valuemin={0}
              aria-valuemax={tasks.length}
              className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-low"
            >
              <div
                className="h-full rounded-full bg-accent transition-all duration-state-change"
                style={{ width: `${(doneCount / tasks.length) * 100}%` }}
              />
            </div>
            <span
              dir="ltr"
              className="font-headline text-label-md text-on-surface-variant tabular-nums"
            >
              {doneCount}/{tasks.length}
            </span>
          </div>

          <ul className="mt-4 grid gap-gutter-sm sm:grid-cols-2">
            {tasks.map((task) => (
              <li
                key={task.key}
                className="flex items-center justify-between gap-gutter-sm rounded-lg bg-surface-container-low px-3 py-2.5"
              >
                <span className="flex min-w-0 items-center gap-gutter-sm">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      task.done
                        ? "bg-accent-container text-on-accent-container"
                        : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {task.done ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-current" />
                    )}
                  </span>
                  <span
                    className={`truncate font-body text-body-md ${
                      task.done ? "text-on-surface-variant line-through" : "text-on-surface"
                    }`}
                  >
                    {task.label}
                  </span>
                </span>
                {!task.done && (
                  <Link
                    to={task.to}
                    className="shrink-0 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
                  >
                    {t.dashboard.start}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
