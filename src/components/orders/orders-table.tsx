import { useLanguage } from "@/hooks/use-language";
import { Money } from "@/components/money";
import { CarrierSendButton } from "@/components/carrier-send-button";
import { buildWhatsAppLink, STATUS_BADGE_CLASS, wilayaLabel, type OrderStatus } from "@/lib/coddz";
import type { Order } from "@/lib/domain";

export function OrdersTable({
  orders,
  selectedIds,
  allSelected,
  onToggleSelectAll,
  onToggleSelect,
  onView,
  onSendToCarrier,
  onUpdateStatus,
  updatePending,
  canSendToCarrier,
  whatsappMessage,
  onSendSms,
  onCallConfirm,
  callPending,
  callOrderId,
  onAiConfirm,
  aiPending,
  aiOrderId,
}: {
  orders: Order[];
  selectedIds: Set<string>;
  allSelected: boolean;
  onToggleSelectAll: () => void;
  onToggleSelect: (id: string) => void;
  onView: (order: Order) => void;
  onSendToCarrier: (order: Order) => void;
  onUpdateStatus: (id: string, status: OrderStatus) => void;
  updatePending: boolean;
  canSendToCarrier: (order: Order) => boolean;
  whatsappMessage: (order: Order) => string;
  onSendSms?: (order: Order) => void;
  onCallConfirm: (order: Order) => void;
  callPending: boolean;
  callOrderId: string | null;
  onAiConfirm: (order: Order) => void;
  aiPending: boolean;
  aiOrderId: string | null;
}) {
  const { t, lang } = useLanguage();
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
      <table className="w-full min-w-[760px] border-collapse text-start">
        <thead className="border-b border-outline-variant bg-surface-container-low">
          <tr>
            <th
              scope="col"
              className="px-4 py-3.5 font-body text-label-md text-on-surface-variant w-12"
            >
              <input
                type="checkbox"
                checked={allSelected}
                onChange={onToggleSelectAll}
                className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                aria-label="Select all"
              />
            </th>
            {[
              t.orders.statusCol,
              t.orders.customer,
              t.orders.phone,
              t.orders.wilaya,
              t.orders.product,
              t.orders.amount,
              t.orders.carrier,
              t.orders.actions,
            ].map((header) => (
              <th
                key={header}
                scope="col"
                className="px-4 py-3.5 font-body text-label-md text-on-surface-variant"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {orders.map((order) => (
            <tr
              key={order.id}
              className="transition-colors duration-state-change hover:bg-surface-container-low"
            >
              <td className="px-4 py-3.5">
                <input
                  type="checkbox"
                  checked={selectedIds.has(order.id)}
                  onChange={() => onToggleSelect(order.id)}
                  className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                  aria-label={`Select order ${order.number}`}
                />
              </td>
              <td className="px-4 py-3.5">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-mono-md tabular-nums text-on-surface">
                    #{order.number || "—"}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {order.source && order.source !== "manual" && (
                      <span className="rounded-full bg-primary-container px-2 py-0.5 font-body text-label-sm text-on-primary-container">
                        {order.source === "api"
                          ? t.integrations.api
                          : order.source === "shopify"
                            ? t.integrations.shopify
                            : order.source === "woocommerce"
                              ? t.integrations.woocommerce
                              : order.source}
                      </span>
                    )}
                    {order.flags?.duplicate && (
                      <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                        {t.orders.badgeDuplicate}
                      </span>
                    )}
                    {order.flags?.blacklisted && (
                      <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                        {t.orders.badgeBlacklist}
                      </span>
                    )}
                    {(order.flags?.previous_returns ?? 0) > 0 && (
                      <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                        {t.orders.badgePreviousReturns}
                      </span>
                    )}
                    {order.flags?.wilaya_unverified && (
                      <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                        {t.orders.badgeWilayaUnverified}
                      </span>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-4 py-3.5 font-body text-body-md text-on-surface">{order.name}</td>
              <td
                className="px-4 py-3.5 font-mono text-mono-md tabular-nums text-on-surface-variant"
                dir="ltr"
              >
                {order.phone}
              </td>
              <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                {wilayaLabel(order.wilaya, lang)}
              </td>
              <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                {order.product}
              </td>
              <td className="px-4 py-3.5 font-headline text-label-lg tabular-nums text-on-surface">
                <Money value={order.amount} />
              </td>
              <td className="px-4 py-3.5">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 font-body text-label-sm ${STATUS_BADGE_CLASS[order.status]}`}
                >
                  {t.status[order.status as OrderStatus]}
                </span>
              </td>
              <td className="px-4 py-3.5">
                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => onView(order)}
                    className="rounded-md bg-surface-container-low px-2.5 py-1.5 font-body text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                  >
                    {t.common.view}
                  </button>
                  {canSendToCarrier(order) && (
                    <CarrierSendButton
                      carrierKey={order.carrier}
                      carrierName={order.carrier}
                      subtitle={t.orders.sendTo}
                      onClick={() => onSendToCarrier(order)}
                    />
                  )}
                  {(order.status === "new" || order.status === "confirmed") && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(order.id, "shipped")}
                      disabled={updatePending}
                      className="rounded-md bg-primary px-2.5 py-1.5 font-headline text-label-sm text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                    >
                      {t.orders.confirmAndSend}
                    </button>
                  )}
                  {order.phone && (
                    <>
                      {order.status === "new" && (
                        <button
                          type="button"
                          onClick={() => onCallConfirm(order)}
                          disabled={callPending && callOrderId === order.id}
                          className="inline-flex items-center gap-1 rounded-md bg-primary-container px-2.5 py-1.5 font-headline text-label-sm text-on-primary-container transition-colors hover:bg-primary disabled:opacity-60"
                        >
                          <span className="material-symbols-outlined text-[16px]">call</span>
                          {callPending && callOrderId === order.id
                            ? t.orders.callInProgress
                            : t.orders.callToConfirm}
                        </button>
                      )}
                      {order.status === "new" && (
                        <button
                          type="button"
                          onClick={() => onAiConfirm(order)}
                          disabled={aiPending && aiOrderId === order.id}
                          className="inline-flex items-center gap-1 rounded-md bg-secondary-container px-2.5 py-1.5 font-headline text-label-sm text-on-secondary-container transition-colors hover:bg-secondary disabled:opacity-60"
                        >
                          <span className="material-symbols-outlined text-[16px]">smart_toy</span>
                          {aiPending && aiOrderId === order.id
                            ? t.orders.aiConfirmInProgress
                            : t.orders.aiConfirm}
                        </button>
                      )}
                      <a
                        href={buildWhatsAppLink(order.phone, whatsappMessage(order))}
                        className="inline-flex items-center gap-1 rounded-md bg-surface-container-low px-2.5 py-1.5 font-body text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                      >
                        <span className="material-symbols-outlined text-[16px]">call</span>
                        {t.orders.call}
                      </a>
                      {onSendSms && (
                        <button
                          type="button"
                          onClick={() => onSendSms(order)}
                          className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-body text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]">sms</span>
                          {t.orders.sendSms}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
