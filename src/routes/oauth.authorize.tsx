import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { ENDPOINTS } from "@/components/integrations/endpoints";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { assignLocation } from "@/lib/browser-navigation";
import { BRAND_NAME } from "@/lib/coddz";
import { LOGIN_LOGO_DATA_URI } from "@/components/login-stitch-data";

export const Route = createFileRoute("/oauth/authorize")({
  component: OAuthAuthorizePage,
  head: () => ({ meta: [{ title: `Authorize access — ${BRAND_NAME}` }] }),
});

type ConsentRequest = {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  resource: string;
  oauthError: string;
};

type StoreOption = { id: string; name: string };

type InvalidReason = "client" | "redirect" | "generic";
type ClientState = "idle" | "loading" | "ready" | "failed";
type StoresState = "idle" | "loading" | "ready" | "needsAuth" | "failed";

function readConsentRequest(): ConsentRequest {
  const params = new URLSearchParams(window.location.search);
  const read = (key: string) => params.get(key) ?? "";
  return {
    clientId: read("client_id"),
    redirectUri: read("redirect_uri"),
    state: read("state"),
    codeChallenge: read("code_challenge"),
    codeChallengeMethod: read("code_challenge_method"),
    scope: read("scope"),
    resource: read("resource"),
    oauthError: read("oauth_error"),
  };
}

function isAllowedConsentRedirect(uri: string): boolean {
  if (!uri || uri.includes("#")) return false;
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.protocol === "https:") return true;
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
  );
}

function invalidReasonFor(request: ConsentRequest): InvalidReason | null {
  if (request.oauthError === "invalid_client") return "client";
  if (request.oauthError === "invalid_redirect_uri") return "redirect";
  if (request.oauthError) return "generic";
  if (!request.clientId || !request.redirectUri) return "generic";
  if (!request.codeChallenge || request.codeChallengeMethod !== "S256") return "generic";
  if (!isAllowedConsentRedirect(request.redirectUri)) return "redirect";
  return null;
}

function OAuthAuthorizePage() {
  const { t } = useLanguage();
  const { user, session, loading: authLoading } = useAuth();
  const [request, setRequest] = useState<ConsentRequest | null>(null);
  const [returnPath, setReturnPath] = useState("/oauth/authorize");
  const [clientName, setClientName] = useState("");
  const [clientState, setClientState] = useState<ClientState>("idle");
  const [storesState, setStoresState] = useState<StoresState>("idle");
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [submitting, setSubmitting] = useState<"approve" | "deny" | null>(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    setRequest(readConsentRequest());
    setReturnPath(`/oauth/authorize${window.location.search}`);
  }, []);

  const invalidReason = request ? invalidReasonFor(request) : null;
  const validRequest = Boolean(request && !invalidReason);
  const accessToken = session?.access_token ?? null;

  useEffect(() => {
    if (!request || invalidReason) return;
    let cancelled = false;
    setClientState("loading");
    fetch(`${ENDPOINTS.mcp}/oauth/client-info?client_id=${encodeURIComponent(request.clientId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("client-info failed");
        const data: unknown = await res.json();
        const name =
          data &&
          typeof data === "object" &&
          typeof (data as { client_name?: unknown }).client_name === "string"
            ? (data as { client_name: string }).client_name
            : "";
        if (cancelled) return;
        setClientName(name || t.oauth.appLabel);
        setClientState("ready");
      })
      .catch(() => {
        if (!cancelled) setClientState("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [request, invalidReason, t.oauth.appLabel]);

  const clientReady = clientState === "ready";

  useEffect(() => {
    if (!validRequest || !clientReady || authLoading) return;
    if (!user || !accessToken) {
      setStoresState("needsAuth");
      return;
    }
    let cancelled = false;
    setStoresState("loading");
    setActionError("");
    fetch(`${ENDPOINTS.mcp}/oauth/stores`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (res) => {
        if (res.status === 401) {
          if (!cancelled) setStoresState("needsAuth");
          return;
        }
        if (!res.ok) throw new Error("stores failed");
        const data: unknown = await res.json();
        if (cancelled) return;
        const rawStores =
          data && typeof data === "object" && Array.isArray((data as { stores?: unknown }).stores)
            ? ((data as { stores: unknown[] }).stores ?? [])
            : [];
        const list: StoreOption[] = rawStores
          .filter(
            (row): row is { id: string; name?: unknown } =>
              Boolean(row) &&
              typeof row === "object" &&
              typeof (row as { id?: unknown }).id === "string",
          )
          .map((row) => ({
            id: row.id,
            name: typeof row.name === "string" && row.name ? row.name : row.id,
          }));
        const email =
          data && typeof data === "object" && (data as { user?: { email?: unknown } }).user
            ? String((data as { user: { email?: unknown } }).user.email ?? "")
            : "";
        setStores(list);
        setSelectedStoreId(list[0]?.id ?? "");
        setUserEmail(email);
        setStoresState("ready");
      })
      .catch(() => {
        if (!cancelled) setStoresState("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [validRequest, clientReady, authLoading, user, accessToken]);

  const decide = async (decision: "approve" | "deny") => {
    if (!request || !session || !validRequest) return;
    if (decision === "approve" && !selectedStoreId) return;
    setSubmitting(decision);
    setActionError("");
    try {
      const res = await fetch(`${ENDPOINTS.mcp}/oauth/authorize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          client_id: request.clientId,
          redirect_uri: request.redirectUri,
          state: request.state || undefined,
          code_challenge: request.codeChallenge,
          code_challenge_method: request.codeChallengeMethod,
          scope: request.scope || undefined,
          resource: request.resource || undefined,
          store_id: decision === "approve" ? selectedStoreId : undefined,
          decision,
        }),
      });
      const data: unknown = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setStoresState("needsAuth");
        return;
      }
      const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
      if (!res.ok || typeof body["redirect_url"] !== "string") {
        const description =
          typeof body["error_description"] === "string" ? body["error_description"] : "";
        setActionError(description || t.oauth.decisionFailed);
        return;
      }
      assignLocation(body["redirect_url"]);
    } catch {
      setActionError(t.oauth.decisionFailed);
    } finally {
      setSubmitting(null);
    }
  };

  const brandHeader = (
    <header className="flex items-center justify-between gap-4">
      <Link to="/" className="flex items-center gap-2.5">
        <img
          src={LOGIN_LOGO_DATA_URI}
          alt={BRAND_NAME}
          className="h-9 w-9 shrink-0 object-contain"
          decoding="async"
        />
        <span className="font-headline text-title-lg text-on-surface">{BRAND_NAME}</span>
      </Link>
      <span className="rounded-full bg-primary-container px-2.5 py-1 font-headline text-label-sm text-on-primary-container">
        MCP
      </span>
    </header>
  );

  const appName = clientName || t.oauth.appLabel;
  const signInHref = `/auth?redirect=${encodeURIComponent(returnPath)}`;

  let body: ReactNode = null;

  if (invalidReason) {
    body = (
      <div className="flex flex-col gap-3 text-center">
        <span className="material-symbols-outlined text-[44px] text-error" aria-hidden="true">
          link_off
        </span>
        <h1 className="font-headline text-title-lg text-on-surface">{t.oauth.heading}</h1>
        <p role="alert" className="font-body text-body-md text-on-surface-variant">
          {invalidReason === "client"
            ? t.oauth.errorInvalidClient
            : invalidReason === "redirect"
              ? t.oauth.errorInvalidRedirect
              : t.oauth.errorInvalidRequest}
        </p>
      </div>
    );
  } else if (!request || clientState === "idle" || clientState === "loading") {
    body = (
      <div className="flex flex-col items-center gap-3 py-6">
        <span
          className="h-9 w-9 animate-spin rounded-full border-2 border-outline-variant border-t-primary"
          aria-hidden="true"
        />
        <span className="font-body text-body-md text-on-surface-variant">{t.oauth.loading}</span>
      </div>
    );
  } else if (clientState === "failed") {
    body = (
      <div className="flex flex-col gap-3 text-center">
        <span className="material-symbols-outlined text-[44px] text-error" aria-hidden="true">
          link_off
        </span>
        <p role="alert" className="font-body text-body-md text-on-surface-variant">
          {t.oauth.errorInvalidClient}
        </p>
      </div>
    );
  } else if (storesState === "needsAuth" || (storesState === "idle" && !authLoading && !user)) {
    body = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-title-lg text-on-surface">{t.oauth.heading}</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            <strong className="text-on-surface">{appName}</strong> {t.oauth.wantsAccess}
          </p>
          <p className="font-body text-body-md text-on-surface-variant">{t.oauth.signInDesc}</p>
        </div>
        <a
          href={signInHref}
          className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-3 font-headline text-label-lg text-on-primary shadow-sm transition-colors hover:bg-primary/90"
        >
          {t.oauth.signInBtn}
        </a>
      </div>
    );
  } else if (storesState === "failed") {
    body = (
      <div className="flex flex-col gap-3 text-center">
        <span className="material-symbols-outlined text-[44px] text-error" aria-hidden="true">
          error
        </span>
        <p role="alert" className="font-body text-body-md text-on-surface-variant">
          {t.oauth.loadStoresFailed}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mx-auto rounded-lg border border-outline-variant px-4 py-2 font-headline text-label-md text-on-surface"
        >
          {t.oauth.retry}
        </button>
      </div>
    );
  } else if (storesState === "ready" && stores.length === 0) {
    body = (
      <div className="flex flex-col gap-3 text-center">
        <span className="material-symbols-outlined text-[44px] text-error" aria-hidden="true">
          storefront
        </span>
        <p role="alert" className="font-body text-body-md text-on-surface-variant">
          {t.oauth.noStores}
        </p>
      </div>
    );
  } else if (storesState === "ready") {
    body = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-title-lg text-on-surface">{t.oauth.heading}</h1>
          {userEmail && (
            <p className="font-body text-label-sm text-on-surface-variant">
              {t.oauth.signedInAs} <strong className="text-on-surface">{userEmail}</strong>
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3">
          <span
            className="material-symbols-outlined flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-on-surface text-[22px] text-surface"
            aria-hidden="true"
          >
            smart_toy
          </span>
          <div className="min-w-0">
            <div className="font-body text-label-sm uppercase tracking-wide text-on-surface-variant">
              {t.oauth.appLabel}
            </div>
            <div className="break-words font-headline text-label-lg text-on-surface">{appName}</div>
          </div>
        </div>

        <p className="font-body text-body-md text-on-surface-variant">
          <strong className="text-on-surface">{appName}</strong> {t.oauth.wantsAccess}
        </p>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="oauth-store" className="font-headline text-label-md text-on-surface">
            {t.oauth.storeLabel}
          </label>
          <select
            id="oauth-store"
            value={selectedStoreId}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            disabled={submitting !== null}
            className="w-full rounded-lg border border-outline-variant bg-surface-container-low/60 px-3 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {stores.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="font-headline text-label-md text-on-surface">
            {t.oauth.permissionsTitle}
          </div>
          <ul className="flex flex-col gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 font-body text-body-md text-on-surface-variant">
            <li className="flex items-start gap-2">
              <span
                className="material-symbols-outlined text-[18px] text-primary"
                aria-hidden="true"
              >
                check_circle
              </span>
              {t.oauth.permRead}
            </li>
            <li className="flex items-start gap-2">
              <span
                className="material-symbols-outlined text-[18px] text-primary"
                aria-hidden="true"
              >
                check_circle
              </span>
              {t.oauth.permWrite}
            </li>
            <li className="flex items-start gap-2">
              <span
                className="material-symbols-outlined text-[18px] text-primary"
                aria-hidden="true"
              >
                check_circle
              </span>
              {t.oauth.permShip}
            </li>
          </ul>
        </div>

        <p className="font-body text-label-sm text-on-surface-variant">{t.oauth.disclaimer}</p>

        {actionError && (
          <p
            role="alert"
            className="rounded-lg border border-error/30 bg-error-container/40 px-3 py-2 font-body text-body-md text-error"
          >
            {actionError}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => void decide("deny")}
            disabled={submitting !== null}
            className="flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-3 font-headline text-label-lg text-on-surface transition-colors hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-60"
          >
            {t.oauth.cancel}
          </button>
          <button
            type="button"
            onClick={() => void decide("approve")}
            disabled={submitting !== null || !selectedStoreId}
            className="flex-[2] rounded-lg bg-primary px-4 py-3 font-headline text-label-lg text-on-primary shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting === "approve" ? t.oauth.authorizing : t.oauth.authorize}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center bg-surface px-4 py-6 font-body text-on-surface antialiased">
      <main className="flex w-full max-w-[440px] flex-1 flex-col gap-5">
        {brandHeader}
        <section className="flex flex-col gap-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
          {body}
        </section>
      </main>
    </div>
  );
}
