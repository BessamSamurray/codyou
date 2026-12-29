import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { LocalDate } from "@/components/local-date";
import { ENDPOINTS } from "./endpoints";
import { copy, errorMessage, pickString } from "./shared";

export function ApiTab({ storeId }: { storeId: string }) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const {
    data: keys = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["api_keys", storeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys")
        .select("id, name, key_prefix, created_at, last_used_at, revoked_at")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [showCreate, setShowCreate] = useState(false);
  const createKeyDialogRef = useModalA11y<HTMLDivElement>(showCreate, () => setShowCreate(false));
  const [keyName, setKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const createKey = async () => {
    if (!keyName.trim()) {
      toast.error(t.integrations.keyNameRequired);
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.rpc("create_api_key", {
        p_store_id: storeId,
        p_name: keyName.trim(),
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      const createdKey = pickString(row, "api_key", "key");
      if (!createdKey) throw new Error(t.integrations.error);
      setNewKey(createdKey);
      qc.invalidateQueries({ queryKey: ["api_keys", storeId] });
      toast.success(t.integrations.keyCreated);
    } catch (e) {
      toast.error(errorMessage(e, t.integrations.error));
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (id: string) => {
    setRevokingId(id);
    try {
      const { error } = await supabase
        .from("api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      setConfirmRevokeId(null);
      qc.invalidateQueries({ queryKey: ["api_keys", storeId] });
      toast.success(t.integrations.keyRevoked);
    } catch (e) {
      toast.error(errorMessage(e, t.integrations.error));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* endpoint + docs */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.endpoint}</h2>
        <div className="mt-3 flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
          <code
            className="min-w-0 flex-1 overflow-x-auto rounded-md bg-surface-container-low px-3 py-2 font-mono text-mono-md text-on-surface"
            dir="ltr"
          >
            {ENDPOINTS.api}
          </code>
          <button
            type="button"
            onClick={() => void copy(ENDPOINTS.api, t)}
            className="shrink-0 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
          >
            {t.integrations.copy}
          </button>
        </div>
      </section>

      {/* keys list */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.apiKeys}</h2>
          <button
            type="button"
            onClick={() => {
              setNewKey(null);
              setKeyName("");
              setShowCreate(true);
            }}
            className="self-start rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
          >
            {`+ ${t.integrations.createKey}`}
          </button>
        </div>

        {isLoading ? (
          <p className="mt-4 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </p>
        ) : isError ? (
          <div
            role="alert"
            className="mt-4 flex flex-col items-center gap-2 text-center font-body text-body-md text-error"
          >
            <p>{t.integrations.loadError}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-md border border-outline-variant px-3 py-1.5 font-headline text-label-sm text-on-surface hover:bg-surface-container-low"
            >
              {t.common.retry}
            </button>
          </div>
        ) : keys.length === 0 ? (
          <p className="mt-4 text-center font-body text-body-md text-on-surface-variant">
            {t.integrations.noKeys}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead className="border-b border-outline-variant bg-surface-container-low">
                <tr>
                  {[
                    t.integrations.name,
                    t.integrations.prefix,
                    t.integrations.created,
                    t.integrations.lastUsed,
                    t.integrations.status,
                    t.integrations.actions,
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 font-body text-label-md text-on-surface-variant"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-body text-body-md text-on-surface">{k.name}</td>
                    <td
                      data-clarity-mask="true"
                      className="px-4 py-3 font-mono text-mono-md text-on-surface-variant"
                      dir="ltr"
                    >
                      {k.key_prefix}...
                    </td>
                    <td className="px-4 py-3 font-body text-label-sm text-on-surface-variant">
                      <LocalDate value={k.created_at} />
                    </td>
                    <td className="px-4 py-3 font-body text-label-sm text-on-surface-variant">
                      {k.last_used_at ? <LocalDate value={k.last_used_at} /> : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-body text-label-sm ${
                          k.revoked_at
                            ? "bg-error-container text-on-error-container"
                            : "bg-accent-container text-on-accent-container"
                        }`}
                      >
                        {k.revoked_at ? t.integrations.revoked : t.integrations.active}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {!k.revoked_at &&
                        (confirmRevokeId === k.id ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void revoke(k.id)}
                              disabled={revokingId === k.id}
                              className="rounded-md bg-error-container px-3 py-1.5 font-headline text-label-sm text-on-error-container disabled:opacity-60"
                            >
                              {revokingId === k.id ? "..." : t.integrations.revokeConfirm}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeId(null)}
                              className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-sm text-on-surface"
                            >
                              {t.integrations.cancel}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeId(k.id)}
                            className="rounded-md bg-error-container px-3 py-1.5 font-headline text-label-sm text-on-error-container"
                          >
                            {t.integrations.revoke}
                          </button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* docs */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.docs}</h2>
        <p className="mt-2 font-body text-body-md text-on-surface-variant">
          {t.integrations.docsIntro}
        </p>
        <pre
          className="mt-3 overflow-x-auto rounded-md bg-surface-container-low p-3 font-mono text-mono-md text-on-surface"
          dir="ltr"
        >
          {`curl -X POST ${ENDPOINTS.api} \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY" \\
  -d '{"customer_name":"أحمد","phone":"0551234567","wilaya":"Alger","items":[{"name":"ساعة","quantity":1,"price":4500}]}'`}
        </pre>
        <pre
          className="mt-3 overflow-x-auto rounded-md bg-surface-container-low p-3 font-mono text-mono-md text-on-surface"
          dir="ltr"
        >
          {`fetch("${ENDPOINTS.api}", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-api-key": "YOUR_API_KEY" },
  body: JSON.stringify({ customer_name: "أحمد", phone: "0551234567", wilaya: "Alger", items: [{ name: "ساعة", quantity: 1, price: 4500 }] })
});`}
        </pre>
        <h3 className="mt-4 font-headline text-title-md text-on-surface">
          {t.integrations.fields}
        </h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                {[
                  t.integrations.field,
                  t.integrations.type,
                  t.integrations.required,
                  t.integrations.description,
                ].map((h) => (
                  <th key={h} className="px-4 py-2 font-body text-label-md text-on-surface-variant">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {[
                ["customer_name", "string", t.integrations.yes, t.integrations.customerName],
                ["phone", "string", t.integrations.yes, t.integrations.phoneDesc],
                ["wilaya", "string", t.integrations.yes, t.integrations.wilayaDesc],
                ["commune", "string", t.integrations.no, t.integrations.commune],
                ["address", "string", t.integrations.no, t.integrations.address],
                ["delivery_type", "home|desk", t.integrations.no, t.integrations.deliveryType],
                ["delivery_price", "number", t.integrations.no, t.integrations.deliveryPrice],
                ["notes", "string", t.integrations.no, t.integrations.notes],
                ["items", "array", t.integrations.yes, t.integrations.items],
                ["external_id", "string", t.integrations.no, t.integrations.externalId],
              ].map((row) => (
                <tr key={row[0]}>
                  {row.map((c, i) => (
                    <td key={i} className="px-4 py-2 font-body text-body-md text-on-surface">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div
            ref={createKeyDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="integration-create-title"
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
          >
            <h2
              id="integration-create-title"
              className="font-headline text-title-lg text-on-surface"
            >
              {t.integrations.createKeyTitle}
            </h2>
            {newKey ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-md bg-warning-container p-3 text-on-warning-container">
                  <p className="font-body text-body-md">{t.integrations.keyWarning}</p>
                </div>
                <code
                  data-clarity-mask="true"
                  className="block break-all rounded-md bg-surface-container-low p-3 font-mono text-mono-md text-on-surface"
                  dir="ltr"
                >
                  {newKey}
                </code>
                <button
                  type="button"
                  onClick={() => void copy(newKey, t)}
                  className="w-full rounded-md bg-primary py-2 font-headline text-label-md text-on-primary"
                >
                  {t.integrations.copy}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="w-full rounded-md bg-surface-container-low py-2 font-headline text-label-md text-on-surface"
                >
                  {t.integrations.close}
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.integrations.keyName}
                  </span>
                  <input
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                  />
                </label>
                <div className="flex gap-gutter-md">
                  <button
                    type="button"
                    onClick={createKey}
                    disabled={creating}
                    className="flex-1 rounded-md bg-primary py-2 font-headline text-label-md text-on-primary disabled:opacity-60"
                  >
                    {creating ? "..." : t.integrations.create}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-md bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface"
                  >
                    {t.integrations.cancel}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
