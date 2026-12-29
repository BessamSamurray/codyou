import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/hooks/use-language";
import { useProducts, useSaveOrder } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import {
  BRAND_NAME,
  CARRIER_OPTIONS,
  WILAYAS,
  formatDA,
  getProductImage,
  normalizeAlgerianPhone,
  type Lang3,
} from "@/lib/coddz";
import { algeriaDateISO } from "@/lib/utils";
import type { Product } from "@/lib/domain";
import { Money } from "@/components/money";

const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

const compactFieldClass =
  "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

/** Phone field follows the mockup: mono digits, icon gutter on the right. */
const phoneFieldClass =
  "w-full rounded-md border border-outline-variant bg-surface-container-lowest py-2.5 pl-3.5 pr-10 text-right font-mono text-mono-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

/**
 * Fallback COD delivery fees from the checkout design mockups
 * (design/screens/checkout-mobile.html + checkout-desktop.html), used when the
 * merchant has no connected carrier quoting a rate for the destination.
 */
const HOME_FEE = 600;
const DESK_FEE = 350;

const ctaClass =
  "inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-3.5 font-headline text-label-lg text-on-primary transition-colors duration-state-change hover:bg-success active:scale-[0.98] disabled:opacity-60";

const errorClass = "font-body text-label-sm text-error";

type DeliveryType = "home" | "desk";
type FormKey = "name" | "phone" | "wilaya" | "commune" | "address";
type FormErrors = Partial<Record<FormKey | "product" | "hub", string>>;

interface CarrierRateResponse {
  price?: number;
}

interface CarrierHub {
  id: string;
  name: string;
  address?: string | null;
}

interface CarrierLocationsResponse {
  hubs?: CarrierHub[] | null;
}

export function CheckoutPage() {
  const { t, lang } = useLanguage();
  const { storeName, storeId } = useAuth();
  const saveOrder = useSaveOrder();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [productId, setProductId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [delivery, setDelivery] = useState<DeliveryType>("home");
  const [form, setForm] = useState({
    name: "",
    phone: "",
    wilaya: "",
    commune: "",
    address: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [placed, setPlaced] = useState(false);
  const [hubId, setHubId] = useState("");
  const [communeForRate, setCommuneForRate] = useState("");

  // Base catalog drives the selected product + totals; the second query only
  // differs from it while the picker search box has text.
  const catalogQuery = useProducts({});
  const searchQuery = useProducts({ search: pickerOpen ? pickerSearch : "" });

  const catalog = useMemo(() => catalogQuery.data?.pages.flat() ?? [], [catalogQuery.data]);
  const results = useMemo(() => searchQuery.data?.pages.flat() ?? [], [searchQuery.data]);

  const product = useMemo(() => {
    if (!catalog.length) return null;
    if (productId) return catalog.find((p) => p.id === productId) ?? catalog[0];
    return catalog[0];
  }, [catalog, productId]);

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
  const connectedCarrier = useMemo(
    () => CARRIER_OPTIONS.find((option) => connectedKeys.includes(option.key)) ?? null,
    [connectedKeys],
  );
  const carrierKey = connectedCarrier?.key ?? "";
  const carrierName = connectedCarrier?.name ?? "";

  // Only quote the carrier once the commune stops changing so typing does not
  // trigger one carrier API call per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setCommuneForRate(form.commune.trim()), 500);
    return () => clearTimeout(timer);
  }, [form.commune]);

  const isDesk = delivery === "desk";
  const canQuote = Boolean(storeId && carrierKey && form.wilaya);

  const rateQuery = useQuery({
    queryKey: ["carrier_rate", storeId, carrierKey, form.wilaya, delivery, communeForRate],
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
          delivery_type: delivery,
        },
      });
      if (error) throw error;
      return data as CarrierRateResponse;
    },
  });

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
    setHubId((prev) => {
      if (prev && list.some((hub) => hub.id === prev)) return prev;
      if (list.length === 1) return list[0]?.id ?? "";
      return "";
    });
  }, [hubsQuery.data, isDesk]);

  const quoted = rateQuery.data?.price;
  const quotedFee =
    typeof quoted === "number" && Number.isFinite(quoted) && quoted >= 0
      ? Math.round(quoted)
      : null;
  const fee = quotedFee ?? (delivery === "home" ? HOME_FEE : DESK_FEE);
  const quotePending = canQuote && rateQuery.isFetching;
  const subtotal = (product?.price ?? 0) * qty;
  const total = subtotal + fee;
  const l = (lang as Lang3) || "ar";
  const ctaLabel = t.checkout.confirm.replace("{total}", formatDA(total, l));
  const cardFee = (type: DeliveryType) =>
    type === delivery ? fee : type === "home" ? HOME_FEE : DESK_FEE;

  const setField = (key: FormKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
  };

  const bumpQty = (delta: number) => setQty((q) => Math.max(1, q + delta));

  const pickProduct = (p: Product) => {
    setProductId(p.id);
    setQty(1);
    setPickerOpen(false);
    setPickerSearch("");
  };

  const handleSubmit = async () => {
    if (quotePending) return;
    const next: FormErrors = {};
    if (!product) next.product = t.checkout.errors.product;
    if (!form.name.trim()) next.name = t.checkout.errors.name;
    const phone = normalizeAlgerianPhone(form.phone);
    if (!phone) next.phone = t.checkout.errors.phone;
    if (!form.wilaya) next.wilaya = t.checkout.errors.wilaya;
    if (!form.commune.trim()) next.commune = t.checkout.errors.commune;
    if (!form.address.trim()) next.address = t.checkout.errors.address;
    const chosenHub = isDesk && canQuote ? hubs.find((hub) => hub.id === hubId) : undefined;
    if (isDesk && canQuote && hubs.length > 0 && !chosenHub) next.hub = t.checkout.errors.hub;
    setErrors(next);
    if (Object.keys(next).length > 0 || !phone || !product) return;
    try {
      await saveOrder.mutateAsync({
        name: form.name.trim(),
        phone,
        wilaya: form.wilaya,
        commune: form.commune.trim(),
        address: form.address.trim(),
        product: product.name,
        productId: product.id,
        quantity: qty,
        // The COD amount the customer pays at the door (product + delivery).
        amount: total,
        delivery_type: delivery,
        delivery_price: fee,
        carrier: carrierName,
        ...(chosenHub ? { hub_id: chosenHub.id } : {}),
        status: "new",
        date: algeriaDateISO(),
      });
      setPlaced(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.common.genericError);
    }
  };

  const resetOrder = () => {
    setPlaced(false);
    setForm({ name: "", phone: "", wilaya: "", commune: "", address: "" });
    setErrors({});
    setQty(1);
    setDelivery("home");
    setHubId("");
  };

  const deliveryCardClass = (active: boolean) =>
    `flex w-full cursor-pointer flex-col gap-1.5 rounded-lg p-4 text-start transition-colors duration-state-change lg:h-full lg:justify-between lg:gap-2 ${
      active
        ? "border-2 border-primary bg-accent-container"
        : "border border-outline-variant bg-surface-container-lowest hover:border-primary"
    }`;

  const header = (
    <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 lg:px-6 lg:py-4">
        <div className="flex items-center gap-2 lg:gap-3">
          <Link
            to="/dashboard"
            aria-label={t.checkout.back}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors duration-state-change hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
          </Link>
          <div>
            <h1 className="font-headline text-title-lg text-on-surface">{t.checkout.title}</h1>
            <p className="font-body text-label-sm text-on-surface-variant">
              {storeName?.trim() || BRAND_NAME} • {t.checkout.quickOrder}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-accent-container px-2.5 py-1 text-on-accent-container lg:gap-1.5 lg:px-3.5 lg:py-1.5">
          <span className="material-symbols-outlined text-[16px] lg:text-[18px]" aria-hidden="true">
            payments
          </span>
          <span className="font-body text-label-sm lg:text-label-md">{t.checkout.cod}</span>
        </span>
      </div>
    </header>
  );

  if (placed) {
    return (
      <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface">
        {header}
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center lg:px-6">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-container text-primary">
            <span className="material-symbols-outlined text-[32px]">task_alt</span>
          </span>
          <h2 className="font-headline text-title-lg text-on-surface">{t.checkout.success}</h2>
          <p className="font-body text-body-md text-on-surface-variant">{t.checkout.successHint}</p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/orders"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-5 py-3 font-headline text-label-lg text-on-primary transition-colors duration-state-change hover:bg-success"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                receipts
              </span>
              {t.checkout.goToOrders}
            </Link>
            <button
              type="button"
              onClick={resetOrder}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-5 py-3 font-headline text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_shopping_cart
              </span>
              {t.checkout.newOrder}
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface">
      {header}

      {/* 2-column desktop checkout; stacked order-entry flow on mobile */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 pb-36 pt-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:px-6 lg:pb-8 lg:pt-8">
        {/* Right column (RTL): buyer + delivery — second on mobile */}
        <div className="order-2 flex flex-col gap-6 lg:col-span-7 lg:col-start-1 lg:row-start-1">
          {/* Buyer information */}
          <section
            className="flex flex-col gap-3 lg:rounded-lg lg:border lg:border-outline-variant lg:bg-surface-container-lowest lg:p-6 lg:shadow-sm"
            data-clarity-mask="true"
          >
            <h2 className="font-headline text-title-lg text-on-surface">{t.checkout.receiver}</h2>

            <label className="flex w-full flex-col gap-1.5">
              <span className="font-body text-label-md text-on-surface">{t.checkout.fullName}</span>
              <input
                type="text"
                value={form.name}
                onChange={(event) => setField("name", event.target.value)}
                placeholder={t.checkout.fullNamePlaceholder}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "error-name" : undefined}
                className={fieldClass}
              />
              {errors.name && (
                <span id="error-name" role="alert" className={errorClass}>
                  {errors.name}
                </span>
              )}
            </label>

            <label className="flex w-full flex-col gap-1.5">
              <span className="font-body text-label-md text-on-surface">{t.checkout.phone}</span>
              <span className="relative flex items-center">
                <span
                  className="pointer-events-none absolute right-3.5 flex items-center text-outline"
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[20px]">call</span>
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  value={form.phone}
                  onChange={(event) => setField("phone", event.target.value)}
                  placeholder="0551 42 89 10"
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={errors.phone ? "error-phone" : undefined}
                  className={phoneFieldClass}
                />
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {t.checkout.phoneHint}
              </span>
              {errors.phone && (
                <span id="error-phone" role="alert" className={errorClass}>
                  {errors.phone}
                </span>
              )}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex w-full flex-col gap-1.5">
                <span className="font-body text-label-md text-on-surface">{t.checkout.wilaya}</span>
                <select
                  value={form.wilaya}
                  onChange={(event) => {
                    setField("wilaya", event.target.value);
                    setHubId("");
                    setErrors((prev) => (prev.hub ? { ...prev, hub: "" } : prev));
                  }}
                  aria-label={t.checkout.wilaya}
                  aria-invalid={errors.wilaya ? true : undefined}
                  aria-describedby={errors.wilaya ? "error-wilaya" : undefined}
                  className={compactFieldClass}
                >
                  <option value="">{t.checkout.selectWilaya}</option>
                  {WILAYAS.map((wilaya) => (
                    <option key={wilaya.code} value={wilaya.code}>
                      {wilaya.code} - {lang === "ar" ? wilaya.ar : wilaya.latin}
                    </option>
                  ))}
                </select>
                {errors.wilaya && (
                  <span id="error-wilaya" role="alert" className={errorClass}>
                    {errors.wilaya}
                  </span>
                )}
              </label>

              <label className="flex w-full flex-col gap-1.5">
                <span className="font-body text-label-md text-on-surface">
                  {t.checkout.commune}
                </span>
                <input
                  type="text"
                  value={form.commune}
                  onChange={(event) => setField("commune", event.target.value)}
                  placeholder={t.checkout.communePlaceholder}
                  aria-invalid={errors.commune ? true : undefined}
                  aria-describedby={errors.commune ? "error-commune" : undefined}
                  className={compactFieldClass}
                />
                {errors.commune && (
                  <span id="error-commune" role="alert" className={errorClass}>
                    {errors.commune}
                  </span>
                )}
              </label>
            </div>

            <label className="flex w-full flex-col gap-1.5">
              <span className="font-body text-label-md text-on-surface">{t.checkout.address}</span>
              <input
                type="text"
                value={form.address}
                onChange={(event) => setField("address", event.target.value)}
                placeholder={t.checkout.addressPlaceholder}
                aria-invalid={errors.address ? true : undefined}
                aria-describedby={errors.address ? "error-address" : undefined}
                className={fieldClass}
              />
              {errors.address && (
                <span id="error-address" role="alert" className={errorClass}>
                  {errors.address}
                </span>
              )}
            </label>
          </section>

          {/* Delivery method */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-title-lg text-on-surface">{t.checkout.delivery}</h2>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-stretch">
              <button
                type="button"
                onClick={() => {
                  setDelivery("home");
                  setHubId("");
                  setErrors((prev) => (prev.hub ? { ...prev, hub: "" } : prev));
                }}
                aria-pressed={delivery === "home"}
                className={`relative ${deliveryCardClass(delivery === "home")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        delivery === "home" ? "text-primary" : "text-on-surface-variant"
                      }`}
                      aria-hidden="true"
                    >
                      home
                    </span>
                    <span
                      className={`font-headline text-title-md ${
                        delivery === "home" ? "text-on-accent-container" : "text-on-surface"
                      }`}
                    >
                      {t.checkout.homeDelivery}
                    </span>
                  </span>
                  <span className="font-headline text-label-lg text-primary tabular-nums">
                    <Money value={cardFee("home")} />
                  </span>
                </span>
                <span
                  className={`font-body text-body-md ${
                    delivery === "home" ? "text-on-accent-container" : "text-on-surface-variant"
                  }`}
                >
                  {t.checkout.homeDeliveryDesc}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDelivery("desk")}
                aria-pressed={delivery === "desk"}
                className={`relative ${deliveryCardClass(delivery === "desk")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        delivery === "desk" ? "text-primary" : "text-on-surface-variant"
                      }`}
                      aria-hidden="true"
                    >
                      store
                    </span>
                    <span
                      className={`font-headline text-title-md ${
                        delivery === "desk" ? "text-on-accent-container" : "text-on-surface"
                      }`}
                    >
                      {t.checkout.stopDesk}
                    </span>
                  </span>
                  <span className="font-headline text-label-lg text-primary tabular-nums">
                    <Money value={cardFee("desk")} />
                  </span>
                </span>
                <span
                  className={`font-body text-body-md ${
                    delivery === "desk" ? "text-on-accent-container" : "text-on-surface-variant"
                  }`}
                >
                  {t.checkout.stopDeskDesc}
                </span>
              </button>
            </div>
            {canQuote && (
              <p
                aria-live="polite"
                className={`font-body text-label-sm ${
                  rateQuery.isFetching
                    ? "text-on-surface-variant"
                    : rateQuery.isError || quotedFee === null
                      ? "text-error"
                      : "text-success"
                }`}
              >
                {rateQuery.isFetching
                  ? t.checkout.feeFetching.replace("{carrier}", carrierName)
                  : rateQuery.isError || quotedFee === null
                    ? t.checkout.feeFallback.replace("{carrier}", carrierName)
                    : t.checkout.feeFromCarrier.replace("{carrier}", carrierName)}
              </p>
            )}
            {isDesk && canQuote && (
              <label className="flex w-full flex-col gap-1.5">
                <span className="font-body text-label-md text-on-surface">
                  {t.checkout.hubLabel}
                </span>
                <select
                  value={hubId}
                  onChange={(event) => {
                    setHubId(event.target.value);
                    setErrors((prev) => (prev.hub ? { ...prev, hub: "" } : prev));
                  }}
                  disabled={hubs.length === 0}
                  aria-invalid={errors.hub ? true : undefined}
                  aria-describedby={errors.hub ? "error-hub" : undefined}
                  className={fieldClass}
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
                    {t.checkout.hubFetching.replace("{carrier}", carrierName)}
                  </span>
                )}
                {!hubsQuery.isFetching && hubsQuery.isError && (
                  <span className="font-body text-label-sm text-error">
                    {t.checkout.hubFailed.replace("{carrier}", carrierName)}
                  </span>
                )}
                {!hubsQuery.isFetching &&
                  !hubsQuery.isError &&
                  hubsQuery.data &&
                  hubs.length === 0 && (
                    <span className="font-body text-label-sm text-on-surface-variant">
                      {t.checkout.hubEmpty.replace("{carrier}", carrierName)}
                    </span>
                  )}
                {errors.hub && (
                  <span id="error-hub" role="alert" className={errorClass}>
                    {errors.hub}
                  </span>
                )}
              </label>
            )}
          </section>
        </div>

        {/* Left column (RTL): sticky product + summary — first on mobile */}
        <aside className="contents lg:sticky lg:top-24 lg:col-span-5 lg:col-start-8 lg:flex lg:flex-col lg:gap-4 lg:row-start-1">
          {/* Product card */}
          {catalogQuery.isLoading ? (
            <div
              aria-busy="true"
              className="order-1 flex w-full items-center gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm lg:p-5"
            >
              <div className="h-20 w-20 shrink-0 animate-pulse rounded-md bg-surface-container" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-5 w-1/2 animate-pulse rounded bg-surface-container" />
                <div className="h-4 w-1/3 animate-pulse rounded bg-surface-container" />
              </div>
            </div>
          ) : product ? (
            <article className="order-1 flex w-full items-center gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm lg:p-5">
              <img
                src={getProductImage(product.image)}
                alt={product.name}
                className="h-20 w-20 shrink-0 rounded-md border border-outline-variant object-cover"
              />
              <div className="flex flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-headline text-title-md text-on-surface">{product.name}</h2>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    aria-label={t.checkout.changeProduct}
                    title={t.checkout.changeProduct}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-outline-variant bg-surface-container-low text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      swap_horiz
                    </span>
                  </button>
                </div>
                {(product.variants || product.category) && (
                  <p className="font-body text-label-md text-on-surface-variant">
                    {product.variants || product.category}
                  </p>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="font-headline text-title-md text-primary tabular-nums">
                    <Money value={product.price} />
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-md border border-outline-variant bg-surface-container-low px-2 py-1">
                    <button
                      type="button"
                      onClick={() => bumpQty(-1)}
                      disabled={qty <= 1}
                      aria-label={t.checkout.decreaseQty}
                      className="flex h-6 w-6 items-center justify-center rounded-sm font-headline text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      -
                    </button>
                    <span
                      aria-live="polite"
                      className="px-1 font-headline text-label-lg text-on-surface tabular-nums"
                    >
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => bumpQty(1)}
                      aria-label={t.checkout.increaseQty}
                      className="flex h-6 w-6 items-center justify-center rounded-sm font-headline text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      +
                    </button>
                  </span>
                </div>
              </div>
            </article>
          ) : (
            <div className="order-1 flex w-full flex-col items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-6 text-center shadow-sm">
              <span
                className="material-symbols-outlined text-[32px] text-on-surface-variant"
                aria-hidden="true"
              >
                inventory_2
              </span>
              <p className="font-headline text-title-md text-on-surface">{t.checkout.noProducts}</p>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.checkout.noProductsHint}
              </p>
              <Link
                to="/products"
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add
                </span>
                {t.checkout.goToProducts}
              </Link>
            </div>
          )}

          {/* Cost breakdown + desktop CTA */}
          <section className="order-3 flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4 lg:gap-3 lg:bg-surface-container-lowest lg:p-5 lg:shadow-sm">
            <h2 className="hidden font-headline text-title-md text-on-surface lg:block">
              {t.checkout.summary}
            </h2>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between font-body text-body-md text-on-surface-variant">
                <span>{t.checkout.productPrice}</span>
                <span className="tabular-nums">
                  <Money value={subtotal} />
                </span>
              </div>
              <div className="flex items-center justify-between font-body text-body-md text-on-surface-variant">
                <span>{t.checkout.shippingFee}</span>
                <span className="tabular-nums">
                  <Money value={fee} />
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-outline-variant pt-2 lg:pt-3">
                <span className="font-headline text-title-md text-on-surface">
                  <span className="lg:hidden">{t.checkout.totalDue}</span>
                  <span className="hidden lg:inline">{t.checkout.total}</span>
                </span>
                <Money value={total} className="font-headline text-headline-md text-primary" />
              </div>
            </div>
            <button
              type="button"
              data-testid="checkout-cta-desktop"
              onClick={() => void handleSubmit()}
              disabled={saveOrder.isPending || quotePending}
              className={`${ctaClass} hidden lg:inline-flex`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                verified_user
              </span>
              <span>{saveOrder.isPending ? t.checkout.submitting : ctaLabel}</span>
            </button>
            <p className="hidden text-center font-body text-label-sm text-on-surface-variant lg:block">
              {t.checkout.noAdvance}
            </p>
          </section>
        </aside>
      </main>

      {/* Sticky mobile checkout dock */}
      <div
        data-testid="checkout-dock"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md flex-col gap-2 border-t border-outline-variant bg-surface-container-lowest px-4 py-3.5 shadow-lg lg:hidden"
      >
        <button
          type="button"
          data-testid="checkout-cta-dock"
          onClick={() => void handleSubmit()}
          disabled={saveOrder.isPending || quotePending}
          className={`${ctaClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            verified_user
          </span>
          <span>{saveOrder.isPending ? t.checkout.submitting : ctaLabel}</span>
        </button>
        <p className="text-center font-body text-label-sm text-on-surface-variant">
          {t.checkout.noAdvance}
        </p>
      </div>

      {/* Product picker */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPickerOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setPickerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-picker-title"
            className="flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-surface-container-lowest shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
              <h2
                id="checkout-picker-title"
                className="font-headline text-title-lg text-on-surface"
              >
                {t.checkout.pickProduct}
              </h2>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setPickerOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="border-b border-outline-variant px-4 py-3">
              <input
                type="search"
                value={pickerSearch}
                onChange={(event) => setPickerSearch(event.target.value)}
                placeholder={t.checkout.searchProducts}
                aria-label={t.checkout.searchProducts}
                autoFocus
                className={fieldClass}
              />
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="p-6 text-center font-body text-body-md text-on-surface-variant">
                  {searchQuery.isFetching ? t.common.loading : t.search.noResults}
                </p>
              ) : (
                results.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pickProduct(p)}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-start transition-colors duration-state-change hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <img
                      src={getProductImage(p.image)}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-md border border-outline-variant object-cover"
                    />
                    <span className="flex flex-1 flex-col">
                      <span className="font-headline text-title-md text-on-surface">{p.name}</span>
                      {(p.variants || p.category) && (
                        <span className="font-body text-label-sm text-on-surface-variant">
                          {p.variants || p.category}
                        </span>
                      )}
                    </span>
                    <span className="font-headline text-title-md text-primary tabular-nums">
                      <Money value={p.price} />
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
