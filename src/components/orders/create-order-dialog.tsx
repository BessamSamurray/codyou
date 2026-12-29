import { useEffect, useState, type RefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useSaveOrder } from "@/hooks/use-data";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { CARRIER_OPTIONS, CARRIERS, normalizeAlgerianPhone, WILAYAS } from "@/lib/coddz";
import { algeriaDateISO } from "@/lib/utils";
import { fieldClass } from "./field-classes";

const emptyForm = {
  name: "",
  phone: "",
  wilaya: "",
  commune: "",
  product: "",
  amount: "",
  deliveryPrice: "",
  carrier: "Yalidine",
  deliveryType: "home" as "home" | "stopdesk",
  hubId: "",
  notes: "",
};

interface CarrierRateResponse {
  price?: number;
  currency?: string;
  delivery_type?: string;
}

interface CarrierHub {
  id: string;
  name: string;
  address?: string | null;
}

interface CarrierLocationsResponse {
  hubs?: CarrierHub[] | null;
}

export function CreateOrderDialog({
  dialogRef,
  onClose,
}: {
  dialogRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}) {
  const { t, lang } = useLanguage();
  const { storeId } = useAuth();
  const saveOrder = useSaveOrder();
  const [phoneError, setPhoneError] = useState("");
  const [form, setForm] = useState({ ...emptyForm });
  const [communeForRate, setCommuneForRate] = useState("");

  const { data: connectedKeys = [] } = useQuery({
    queryKey: ["carrier_connections_keys", storeId],
    enabled: Boolean(storeId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carrier_connections")
        .select("carrier")
        .eq("store_id", storeId!)
        .eq("status", "active");
      if (error) throw error;
      return (data ?? []).map((row) => String(row.carrier));
    },
  });
  const connectedSignature = connectedKeys.join(",");

  useEffect(() => {
    if (!connectedKeys.length) return;
    setForm((prev) => {
      const currentKey = CARRIER_OPTIONS.find((option) => option.name === prev.carrier)?.key;
      if (currentKey && connectedKeys.includes(currentKey)) return prev;
      const first = CARRIER_OPTIONS.find((option) => connectedKeys.includes(option.key));
      return first ? { ...prev, carrier: first.name, deliveryPrice: "" } : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectedSignature]);

  // Only query the carrier once the commune stops changing so typing does not
  // trigger one carrier API call per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setCommuneForRate(form.commune.trim()), 500);
    return () => clearTimeout(timer);
  }, [form.commune]);

  const carrierKey = CARRIER_OPTIONS.find((option) => option.name === form.carrier)?.key ?? "";
  const carrierConnected = Boolean(carrierKey && connectedKeys.includes(carrierKey));
  const canQuote = Boolean(storeId && carrierConnected && form.wilaya);

  const rateQuery = useQuery({
    queryKey: ["carrier_rate", storeId, carrierKey, form.wilaya, form.deliveryType, communeForRate],
    enabled: canQuote,
    retry: false,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("carrier-rate", {
        body: {
          store_id: storeId,
          carrier: carrierKey,
          wilaya: form.wilaya,
          commune: communeForRate || null,
          delivery_type: form.deliveryType,
        },
      });
      if (error) throw error;
      return data as CarrierRateResponse;
    },
  });

  useEffect(() => {
    const price = rateQuery.data?.price;
    if (typeof price !== "number" || !Number.isFinite(price)) return;
    setForm((prev) => ({ ...prev, deliveryPrice: String(Math.round(price)) }));
  }, [rateQuery.data]);

  const isDesk = form.deliveryType === "stopdesk";
  const hubsQuery = useQuery({
    queryKey: ["carrier_hubs", storeId, carrierKey, form.wilaya],
    enabled: canQuote && isDesk,
    retry: false,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("carrier-locations", {
        body: {
          store_id: storeId,
          carrier: carrierKey,
          wilaya: form.wilaya,
          commune: communeForRate || null,
        },
      });
      if (error) throw error;
      const response = data as CarrierLocationsResponse | null;
      return (response?.hubs ?? []).filter((hub) => hub && typeof hub.id === "string");
    },
  });
  const hubs = hubsQuery.data ?? [];

  useEffect(() => {
    if (!isDesk) return;
    const list = hubsQuery.data;
    if (!list) return;
    setForm((prev) => {
      if (prev.hubId && list.some((hub) => hub.id === prev.hubId)) return prev;
      if (list.length === 1) return { ...prev, hubId: list[0]?.id ?? "" };
      return prev.hubId ? { ...prev, hubId: "" } : prev;
    });
  }, [hubsQuery.data, isDesk]);

  const handleCreate = async () => {
    if (!form.name.trim()) {
      toast.error(t.products.name);
      return;
    }
    const phone = normalizeAlgerianPhone(form.phone);
    if (!phone) {
      setPhoneError(t.orders.invalidPhone);
      return;
    }
    setPhoneError("");
    const commune = form.commune.trim();
    try {
      await saveOrder.mutateAsync({
        name: form.name.trim(),
        phone,
        wilaya: form.wilaya,
        ...(commune ? { commune } : {}),
        product: form.product,
        amount: Number(form.amount) || 0,
        delivery_price: Number(form.deliveryPrice) || 0,
        carrier: form.carrier,
        delivery_type: form.deliveryType,
        ...(isDesk && form.hubId ? { hub_id: form.hubId } : {}),
        status: "new",
        notes: form.notes,
        date: algeriaDateISO(),
      });
      onClose();
      setForm({ ...emptyForm });
      toast.success(t.orders.newOrder);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-create-title"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl"
        ref={dialogRef}
        data-clarity-mask="true"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onClose()}
            aria-label={t.common.close}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0">
              <h2 id="orders-create-title" className="font-headline text-title-lg text-on-surface">
                {t.orders.newOrder}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">{t.orders.subtitle}</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-container text-on-accent-container">
              <span className="material-symbols-outlined text-[20px]">add_box</span>
            </span>
          </div>
        </div>
        <div className="grid gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.orders.customer}
            </span>
            <input
              className={fieldClass}
              placeholder={t.orders.customer}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.orders.phone}
            </span>
            <input
              className={fieldClass}
              dir="ltr"
              value={form.phone}
              onChange={(event) => {
                setForm({ ...form, phone: event.target.value });
                setPhoneError("");
              }}
              placeholder="0551 23 45 67"
            />
            {phoneError && <span className="font-body text-label-sm text-error">{phoneError}</span>}
          </label>
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.orders.wilaya}
              </span>
              <select
                className={fieldClass}
                value={form.wilaya}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    wilaya: event.target.value,
                    deliveryPrice: "",
                    hubId: "",
                  }))
                }
              >
                <option value="">{t.orders.allWilayas}</option>
                {WILAYAS.map((wilaya) => (
                  <option key={wilaya.code} value={wilaya.latin}>
                    {wilaya.code} - {lang === "ar" ? wilaya.ar : wilaya.latin}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.orders.commune}
              </span>
              <input
                className={fieldClass}
                placeholder={t.orders.commune}
                value={form.commune}
                onChange={(event) => setForm((prev) => ({ ...prev, commune: event.target.value }))}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.orders.carrier}
              </span>
              <select
                className={fieldClass}
                value={form.carrier}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    carrier: event.target.value,
                    deliveryPrice: "",
                    hubId: "",
                  }))
                }
              >
                {CARRIERS.map((carrier) => (
                  <option key={carrier} value={carrier}>
                    {carrier}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {lang === "ar"
                  ? "نوع التوصيل"
                  : lang === "fr"
                    ? "Type de livraison"
                    : "Delivery type"}
              </span>
              <select
                className={fieldClass}
                value={form.deliveryType}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    deliveryType: event.target.value as "home" | "stopdesk",
                    deliveryPrice: "",
                    hubId: "",
                  }))
                }
              >
                <option value="home">
                  {lang === "ar" ? "إلى المنزل" : lang === "fr" ? "Domicile" : "Home delivery"}
                </option>
                <option value="stopdesk">
                  {lang === "ar"
                    ? "مكتب (Stop Desk)"
                    : lang === "fr"
                      ? "Bureau (Stop Desk)"
                      : "Stop desk"}
                </option>
              </select>
            </label>
          </div>
          {isDesk && canQuote && (
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.orders.sendHub}
              </span>
              <select
                className={fieldClass}
                value={form.hubId}
                onChange={(event) => setForm((prev) => ({ ...prev, hubId: event.target.value }))}
                disabled={hubs.length === 0}
              >
                <option value="">—</option>
                {hubs.map((hub) => (
                  <option key={hub.id} value={hub.id}>
                    {hub.address ? `${hub.name} — ${hub.address}` : hub.name}
                  </option>
                ))}
              </select>
              {hubsQuery.isFetching && (
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.orders.deskHubFetching.replace("{carrier}", form.carrier)}
                </span>
              )}
              {!hubsQuery.isFetching && hubsQuery.isError && (
                <span className="font-body text-label-sm text-error">
                  {t.orders.deskHubFailed.replace("{carrier}", form.carrier)}
                </span>
              )}
              {!hubsQuery.isFetching &&
                !hubsQuery.isError &&
                hubsQuery.data &&
                hubs.length === 0 && (
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.orders.deskHubEmpty.replace("{carrier}", form.carrier)}
                  </span>
                )}
            </label>
          )}
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.orders.product}
              </span>
              <input
                className={fieldClass}
                placeholder={t.orders.product}
                value={form.product}
                onChange={(event) => setForm({ ...form, product: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.orders.amount}
              </span>
              <input
                type="number"
                min="0"
                className={fieldClass}
                placeholder={t.orders.amount}
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.orders.deliveryFee}
            </span>
            <input
              type="number"
              min="0"
              className={fieldClass}
              placeholder="0"
              value={form.deliveryPrice}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, deliveryPrice: event.target.value }))
              }
            />
            {canQuote && rateQuery.isFetching && (
              <span className="font-body text-label-sm text-on-surface-variant">
                {t.orders.deliveryPriceFetching.replace("{carrier}", form.carrier)}
              </span>
            )}
            {canQuote && !rateQuery.isFetching && rateQuery.isError && (
              <span className="font-body text-label-sm text-error">
                {t.orders.deliveryPriceFailed.replace("{carrier}", form.carrier)}
              </span>
            )}
            {canQuote && !rateQuery.isFetching && rateQuery.data && (
              <span className="font-body text-label-sm text-success">
                {t.orders.deliveryPriceAuto.replace("{carrier}", form.carrier)}
              </span>
            )}
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.orders.notes}
            </span>
            <textarea
              rows={3}
              className={fieldClass}
              placeholder={t.orders.notesPlaceholder}
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
          </label>
          <div className="flex items-center gap-gutter-md border-t border-outline-variant pt-3">
            <button
              type="button"
              onClick={() => onClose()}
              className="rounded-md bg-surface-container-low px-4 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container"
            >
              {t.orders.cancel}
            </button>
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={saveOrder.isPending}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              {t.orders.save}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
