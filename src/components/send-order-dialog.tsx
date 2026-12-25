import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { functionErrorMessage } from "@/lib/carrier-errors";
import type { Order } from "@/lib/domain";
import { useModalA11y } from "@/hooks/use-modal-a11y";

const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

interface CarrierTerritory {
  id: string;
  code?: number | null;
  name: string;
  level: string;
  parentId?: string | null;
}

interface CarrierHub {
  id: string;
  name: string;
  address?: string | null;
  cityTerritoryId?: string | null;
}

interface LocationResolution {
  resolved: boolean;
  reason?: string;
  choices?: CarrierTerritory[];
  cityTerritoryId?: string | null;
  districtTerritoryId?: string | null;
}

interface LocationsData {
  territories: CarrierTerritory[];
  hubs: CarrierHub[];
  resolution: LocationResolution;
}

interface SendResponse {
  shipment?: { tracking_number?: string | null; label_url?: string | null } | null;
  alreadySent?: boolean;
  message?: string;
}

interface SendOrderDialogProps {
  order: Order | null;
  onClose: () => void;
}

function isLevel(territory: CarrierTerritory, level: "wilaya" | "commune"): boolean {
  return (
    territory.level
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim() === level
  );
}

function uniqueTerritories(items: CarrierTerritory[]): CarrierTerritory[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function territoryLabel(item: CarrierTerritory): string {
  const code = item.code != null ? `${String(item.code).padStart(2, "0")} - ` : "";
  return `${code}${item.name}`;
}

export function SendOrderDialog({ order, onClose }: SendOrderDialogProps) {
  if (!order) return null;
  return <SendOrderDialogBody key={order.id} order={order} onClose={onClose} />;
}

const CARRIER_LABELS: Record<string, string> = {
  zrexpress: "ZR Express",
  ecomdelivery: "Ecom Delivery",
  osenexpress: "OSEN Logistic",
  terminaldelivery: "Terminal One Delivery",
  zimou: "Zimou Express",
};

function SendOrderDialogBody({ order, onClose }: SendOrderDialogProps & { order: Order }) {
  const { t } = useLanguage();
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  const [cityId, setCityId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [hubId, setHubId] = useState("");
  const savedHubId = order.hub_id ?? "";
  const hubTouched = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const dialogRef = useModalA11y<HTMLDivElement>(true, onClose);
  const [tracking, setTracking] = useState<string | null>(null);
  const [labelUrl, setLabelUrl] = useState<string | null>(null);
  const [carrierKey, setCarrierKey] = useState("zrexpress");
  const [deliveryTypeChoice, setDeliveryTypeChoice] = useState<"home" | "desk">(
    String(order.delivery_type ?? "").toLowerCase() === "desk" ? "desk" : "home",
  );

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
      return (data ?? []).map((r) => String(r.carrier));
    },
  });
  const carrierOptions = Object.entries(CARRIER_LABELS).filter(([key]) =>
    connectedKeys.includes(key),
  );
  const carrierLabel = CARRIER_LABELS[carrierKey] ?? "ZR Express";
  const withCarrier = (s: string) => s.replaceAll("ZR Express", carrierLabel);

  useEffect(() => {
    if (connectedKeys.length && !connectedKeys.includes(carrierKey)) {
      setCarrierKey(connectedKeys[0] ?? "zrexpress");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectedKeys.join(",")]);

  const deliveryType = deliveryTypeChoice;
  const isDesk = deliveryType === "desk";
  const hasAddress = Boolean(order.wilaya?.trim());

  const locations = useQuery<LocationsData>({
    queryKey: ["carrier_locations", storeId, order.id, carrierKey],
    enabled: Boolean(storeId && hasAddress),
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("carrier-locations", {
        body: {
          store_id: storeId,
          carrier: carrierKey,
          wilaya: order.wilaya,
          commune: order.commune ?? null,
        },
      });
      if (error) throw error;
      return data as LocationsData;
    },
  });

  const resolution = locations.data?.resolution;
  const territories = useMemo(() => locations.data?.territories ?? [], [locations.data]);

  const cityChoices = useMemo(() => {
    if (!resolution) return [];
    const choices =
      resolution.reason === "wilaya" && resolution.choices?.length
        ? resolution.choices
        : territories;
    return uniqueTerritories(choices).filter((item) => isLevel(item, "wilaya"));
  }, [resolution, territories]);

  const districtChoices = useMemo(() => {
    if (!cityId) return [];
    return uniqueTerritories(territories).filter(
      (item) => isLevel(item, "commune") && item.parentId === cityId,
    );
  }, [cityId, territories]);

  const hubs = useMemo(() => {
    const all = locations.data?.hubs ?? [];
    if (!cityId) return all;
    return all.filter((hub) => !hub.cityTerritoryId || hub.cityTerritoryId === cityId);
  }, [cityId, locations.data]);

  useEffect(() => {
    if (!resolution) return;
    if (resolution.resolved && resolution.cityTerritoryId && resolution.districtTerritoryId) {
      setCityId(resolution.cityTerritoryId);
      setDistrictId(resolution.districtTerritoryId);
      return;
    }
    if (resolution.reason === "wilaya" && resolution.choices?.length === 1) {
      setCityId(resolution.choices[0]?.id ?? "");
    } else {
      setCityId(resolution.cityTerritoryId ?? "");
    }
    setDistrictId(resolution.districtTerritoryId ?? "");
  }, [resolution]);

  // Keeps the saved pickup point chosen at order creation, and drops a stale
  // hub when the city (and therefore the hub list) changes.
  useEffect(() => {
    setHubId((prev) => {
      if (prev && hubs.some((hub) => hub.id === prev)) return prev;
      if (!hubTouched.current && savedHubId && hubs.some((hub) => hub.id === savedHubId)) {
        return savedHubId;
      }
      return "";
    });
  }, [cityId, hubs, savedHubId]);

  useEffect(() => {
    if (!cityId) return;
    if (districtId && districtChoices.some((item) => item.id === districtId)) return;
    setDistrictId(districtChoices.length === 1 ? (districtChoices[0]?.id ?? "") : "");
  }, [cityId, districtChoices, districtId]);

  useEffect(() => {
    if (!locations.error) return;
    void functionErrorMessage(locations.error, {
      fallback: t.orders.sendLocationsFailed,
      unauthorized: t.orders.sendUnauthorized,
      network: t.orders.sendNetwork,
    }).then(setFormError);
  }, [locations.error, t]);

  const send = useMutation({
    mutationFn: async () => {
      // ZRExpress reads delivery_type from the order row; persist the selected type first.
      if (String(order.delivery_type ?? "").toLowerCase() !== deliveryTypeChoice) {
        const { error: updateError } = await supabase
          .from("orders")
          .update({ delivery_type: deliveryTypeChoice })
          .eq("id", order.id);
        if (updateError) throw updateError;
      }

      const body: Record<string, unknown> = {
        store_id: storeId,
        carrier: carrierKey,
        order_id: order.id,
        city_territory_id: cityId,
        district_territory_id: districtId,
      };
      if (isDesk) body["hub_id"] = hubId;
      const { data, error } = await supabase.functions.invoke("carrier-send-order", { body });
      if (error) throw error;
      return data as SendResponse | null;
    },
    onSuccess: async (data) => {
      const providerTracking = data?.shipment?.tracking_number?.trim() || null;
      const providerLabelUrl = data?.shipment?.label_url?.trim() || null;
      setTracking(providerTracking);
      setLabelUrl(providerLabelUrl);
      setFormError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders", storeId] }),
        queryClient.invalidateQueries({ queryKey: ["shipments", storeId] }),
        queryClient.invalidateQueries({ queryKey: ["delivery_stats", storeId] }),
        queryClient.invalidateQueries({ queryKey: ["order_events", order.id] }),
      ]);
      toast.success(
        providerTracking
          ? withCarrier(t.orders.sendSuccess).replace("{tracking}", providerTracking)
          : withCarrier(t.orders.sendSuccessNoTracking),
      );
    },
    onError: async (error) => {
      setFormError(
        await functionErrorMessage(error, {
          fallback: withCarrier(t.orders.sendFailed),
          unauthorized: t.orders.sendUnauthorized,
          network: t.orders.sendNetwork,
        }),
      );
    },
  });

  const submit = () => {
    if (send.isPending) return;
    if (!storeId) {
      setFormError(t.orders.sendUnauthorized);
      return;
    }
    if (!hasAddress) {
      setFormError(t.orders.sendMissingAddress);
      return;
    }
    if (!cityId || !districtId) {
      setFormError(t.orders.sendSelectTerritory);
      return;
    }
    if (isDesk && !hubId) {
      setFormError(t.orders.sendHubRequired);
      return;
    }
    setFormError(null);
    send.mutate();
  };

  const canSubmit =
    Boolean(storeId && cityId && districtId && (!isDesk || hubId)) &&
    !locations.isLoading &&
    !send.isPending &&
    !tracking;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="send-order-title"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="send-order-title" className="font-headline text-title-lg text-on-surface">
              {withCarrier(t.orders.sendTitle)}
            </h2>
            <p className="mt-1 font-body text-body-md text-on-surface-variant">
              #{order.number || "—"} • {order.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {carrierOptions.length > 1 && (
          <label className="mt-3 flex flex-col gap-1.5">
            <span className="font-headline text-label-md text-on-surface">{t.orders.carrier}</span>
            <select
              value={carrierKey}
              onChange={(event) => {
                setCarrierKey(event.target.value);
                setCityId("");
                setDistrictId("");
                setHubId("");
                setFormError(null);
                setTracking(null);
                setLabelUrl(null);
              }}
              className={fieldClass}
            >
              {carrierOptions.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="mt-3 font-body text-body-md text-on-surface-variant">
          {withCarrier(t.orders.sendHint)}
        </p>

        {locations.isLoading && (
          <p className="mt-4 font-body text-body-md text-on-surface-variant">
            {t.orders.sendLoading}
          </p>
        )}

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-md bg-error-container px-3 py-2 font-body text-body-md text-on-error-container"
          >
            {formError}
          </div>
        )}

        {locations.error && (
          <button
            type="button"
            onClick={() => void locations.refetch()}
            className="mt-2 rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-md text-on-surface"
          >
            {t.orders.sendRetry}
          </button>
        )}

        {tracking && (
          <div className="mt-4 rounded-md bg-success-container px-3 py-2 font-body text-body-md text-on-success-container">
            <p>{t.orders.sendSuccess.replace("{tracking}", tracking)}</p>
            {labelUrl && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await fetch(labelUrl);
                    if (!res.ok) throw new Error("fetch failed");
                    const blob = await res.blob();
                    const pdfBlob =
                      blob.type === "application/pdf"
                        ? blob
                        : new Blob([blob], { type: "application/pdf" });
                    const url = URL.createObjectURL(pdfBlob);
                    window.open(url, "_blank", "noopener,noreferrer");
                    setTimeout(() => URL.revokeObjectURL(url), 60000);
                  } catch {
                    window.open(labelUrl, "_blank", "noopener,noreferrer");
                  }
                }}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success"
              >
                <span className="material-symbols-outlined text-[18px]">print</span>
                {t.orders.openBordereau}
              </button>
            )}
          </div>
        )}

        {!tracking && (
          <div className="mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-headline text-label-md text-on-surface">
                {t.integrations.deliveryType}
              </span>
              <select
                className={fieldClass}
                value={deliveryTypeChoice}
                onChange={(event) => {
                  const next = event.target.value === "desk" ? "desk" : "home";
                  setDeliveryTypeChoice(next);
                  if (next !== "desk") setHubId("");
                }}
              >
                <option value="home">{t.onboarding.homeDelivery}</option>
                <option value="desk">{t.onboarding.deskDelivery}</option>
              </select>
            </label>

            {locations.data && (
              <>
                <p
                  className={`font-body text-body-md ${resolution?.resolved ? "text-success" : "text-on-error-container"}`}
                >
                  {resolution?.resolved ? t.orders.sendResolved : t.orders.sendUnresolved}
                </p>

                <label className="flex flex-col gap-1">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.orders.sendCity}
                  </span>
                  <select
                    className={fieldClass}
                    value={cityId}
                    onChange={(event) => setCityId(event.target.value)}
                  >
                    <option value="">—</option>
                    {cityChoices.map((item) => (
                      <option key={item.id} value={item.id}>
                        {territoryLabel(item)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.orders.sendDistrict}
                  </span>
                  <select
                    className={fieldClass}
                    value={districtId}
                    onChange={(event) => setDistrictId(event.target.value)}
                    disabled={!cityId || districtChoices.length === 0}
                  >
                    <option value="">—</option>
                    {districtChoices.map((item) => (
                      <option key={item.id} value={item.id}>
                        {territoryLabel(item)}
                      </option>
                    ))}
                  </select>
                  {cityId && districtChoices.length === 0 && (
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {t.orders.sendNoDistricts}
                    </span>
                  )}
                </label>

                {isDesk && (
                  <label className="flex flex-col gap-1">
                    <span className="font-headline text-label-md text-on-surface">
                      {t.orders.sendHub}
                    </span>
                    <select
                      className={fieldClass}
                      value={hubId}
                      onChange={(event) => {
                        hubTouched.current = true;
                        setHubId(event.target.value);
                      }}
                    >
                      <option value="">—</option>
                      {hubs.map((hub) => (
                        <option key={hub.id} value={hub.id}>
                          {hub.address ? `${hub.name} — ${hub.address}` : hub.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center gap-gutter-md border-t border-outline-variant pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-surface-container-low px-4 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container"
          >
            {t.orders.cancel}
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">local_shipping</span>
            {send.isPending ? t.orders.sendSending : t.orders.sendCreateParcel}
          </button>
        </div>
      </div>
    </div>
  );
}
