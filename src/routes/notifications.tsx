import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useLanguage } from "@/hooks/use-language";
import { useNotifications } from "@/hooks/use-notifications";

export const Route = createFileRoute("/notifications")({
  component: () => (
    <RequireAuth>
      <NotificationsPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Notifications — COD YOU" }] }),
});

type Severity = "error" | "warning" | "info";

function NotificationsPage() {
  const { t } = useLanguage();
  const { alerts, unreadCount, readIds, markRead, markAllRead, isLoading, copy } =
    useNotifications();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const visible = filter === "unread" ? alerts.filter((a) => !readIds.has(a.id)) : alerts;

  const tone = (severity: Severity) =>
    severity === "error"
      ? "border-error/30 bg-error-container/40 text-error"
      : severity === "warning"
        ? "border-warning/30 bg-warning-container/40 text-warning"
        : "border-outline-variant bg-surface-container-low text-primary";

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {copy.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{copy.subtitle}</p>
          </div>
          {alerts.length > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center justify-center rounded-md border border-outline-variant px-3.5 py-2.5 font-headline text-label-md text-primary transition-colors hover:bg-surface-container-low"
            >
              {copy.markAllRead}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-3">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
            <p className="font-body text-body-sm text-on-surface-variant">{copy.needsAction}</p>
            <p className="mt-1 font-headline text-display-sm text-on-surface tabular-nums">
              {alerts.length}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
            <p className="font-body text-body-sm text-on-surface-variant">{copy.unread}</p>
            <p className="mt-1 font-headline text-display-sm text-warning tabular-nums">
              {unreadCount}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm col-span-2 lg:col-span-1">
            <p className="font-body text-body-sm text-on-surface-variant">{copy.all}</p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-md px-3 py-2 font-headline text-label-md ${filter === "all" ? "bg-primary text-on-primary" : "border border-outline-variant text-on-surface-variant"}`}
              >
                {copy.all}
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={`rounded-md px-3 py-2 font-headline text-label-md ${filter === "unread" ? "bg-primary text-on-primary" : "border border-outline-variant text-on-surface-variant"}`}
              >
                {copy.unread}
              </button>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
            <p className="font-headline text-title-lg text-on-surface">{copy.allClear}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {visible.map((alert) => {
              const read = readIds.has(alert.id);
              return (
                <article
                  key={alert.id}
                  className={`rounded-xl border bg-surface-container-lowest p-4 shadow-sm ${read ? "border-outline-variant opacity-75" : "border-outline-variant"}`}
                >
                  <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 font-headline text-label-sm ${tone(alert.severity)}`}
                        >
                          {alert.count}{" "}
                          {alert.id === "unpaid-cod" ||
                          alert.id === "returned-shipments" ||
                          alert.id === "stuck-shipments"
                            ? copy.shipments
                            : alert.id.includes("stock")
                              ? copy.products
                              : copy.orders}
                        </span>
                        {!read && (
                          <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-1 font-headline text-label-sm text-primary">
                            {copy.unread}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2 font-headline text-title-lg text-on-surface">
                        {alert.title}
                      </h2>
                      <p className="mt-1 font-body text-body-md text-on-surface-variant">
                        {alert.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!read && (
                        <button
                          type="button"
                          onClick={() => markRead(alert.id)}
                          className="rounded-md border border-outline-variant px-3 py-2 font-headline text-label-md text-on-surface-variant hover:bg-surface-container-low"
                        >
                          {copy.markRead}
                        </button>
                      )}
                      <Link
                        to={alert.to}
                        className="inline-flex items-center justify-center rounded-md bg-primary px-3.5 py-2 font-headline text-label-md text-on-primary hover:bg-success"
                      >
                        {alert.cta}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
