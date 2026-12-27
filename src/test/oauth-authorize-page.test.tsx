/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LANGUAGE_STORAGE_KEY } from "@/lib/i18n";
import { ENDPOINTS } from "@/components/integrations/endpoints";

const { assignMock } = vi.hoisted(() => ({ assignMock: vi.fn() }));

vi.mock("@/lib/browser-navigation", () => ({ assignLocation: assignMock }));

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({ children, to, activeProps: _activeProps, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

import { Route as OAuthRoute } from "@/routes/oauth.authorize";

const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const REDIRECT = "https://chatgpt.com/connector_platform_oauth_redirect";

const consentSearch = (overrides: Record<string, string | null> = {}) => {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: "cody_client_test",
    redirect_uri: REDIRECT,
    code_challenge: CHALLENGE,
    code_challenge_method: "S256",
    state: "st-1",
    scope: "mcp",
    resource: ENDPOINTS.mcp,
  });
  for (const [key, value] of Object.entries(overrides)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  return `/oauth/authorize?${params.toString()}`;
};

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    loading: false,
    storeLoaded: false,
    storeId: null,
    storeName: null,
    storeWilaya: null,
    userRole: null,
    onboardingCompleted: false,
    onboardingStep: 0,
    signOut: async () => {},
    refreshStore: async () => {},
    ...overrides,
  };
}

const signedInAuth = () =>
  makeAuth({
    user: { id: "user-1", email: "merchant@example.com" } as any,
    session: { access_token: "user-jwt" } as any,
    storeLoaded: true,
  });

type FetchCall = { url: string; init: RequestInit | undefined };

function installFetch(handlers: {
  clientInfo?: () => Response;
  stores?: () => Response;
  decision?: (body: any) => Response;
}) {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.startsWith(`${ENDPOINTS.mcp}/oauth/client-info`)) {
      return (
        handlers.clientInfo?.() ??
        new Response(JSON.stringify({ client_id: "cody_client_test", client_name: "ChatGPT" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );
    }
    if (url === `${ENDPOINTS.mcp}/oauth/stores`) {
      return (
        handlers.stores?.() ??
        new Response(
          JSON.stringify({
            stores: [
              { id: "store-1", name: "Store One" },
              { id: "store-2", name: "Store Two" },
            ],
            user: { email: "merchant@example.com" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        )
      );
    }
    if (url === `${ENDPOINTS.mcp}/oauth/authorize` && init?.method === "POST") {
      const body = JSON.parse(String(init.body ?? "{}"));
      return (
        handlers.decision?.(body) ??
        new Response(
          JSON.stringify({
            redirect_url: `${REDIRECT}?${body.decision === "approve" ? `code=cody_oc_x&state=${body.state}` : `error=access_denied&state=${body.state}`}`,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        )
      );
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

function renderPage(auth: AuthContextValue) {
  const Component = OAuthRoute.options.component!;
  return render(
    <LanguageProvider>
      <AuthContext.Provider value={auth}>
        <Component />
      </AuthContext.Provider>
    </LanguageProvider>,
  );
}

beforeEach(() => {
  assignMock.mockReset();
  window.localStorage.clear();
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
  window.history.replaceState({}, "", consentSearch());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OAuth consent page (/oauth/authorize)", () => {
  it("asks unauthenticated users to sign in and returns them to the consent request", async () => {
    const { calls } = installFetch({});
    renderPage(makeAuth());

    expect(
      await screen.findByRole("heading", { name: "Connect an app to your store" }),
    ).toBeInTheDocument();
    expect(screen.getByText("ChatGPT")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Sign in" });
    expect(link).toHaveAttribute("href", `/auth?redirect=${encodeURIComponent(consentSearch())}`);
    expect(calls.some((call) => call.url.endsWith("/oauth/stores"))).toBe(false);
  });

  it("shows the consent card for signed-in users and posts the approval with the selected store", async () => {
    const { calls } = installFetch({});
    renderPage(signedInAuth());

    const select = await screen.findByRole("combobox", { name: "Store" });
    expect(select).toHaveValue("store-1");
    expect(screen.getAllByText("ChatGPT").length).toBeGreaterThan(0);
    expect(screen.getByText("merchant@example.com")).toBeInTheDocument();
    expect(
      screen.getByText("Read orders, customers, products, expenses and shipments"),
    ).toBeInTheDocument();

    const storesCall = calls.find((call) => call.url.endsWith("/oauth/stores"))!;
    expect((storesCall.init?.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer user-jwt",
    );

    fireEvent.change(select, { target: { value: "store-2" } });
    fireEvent.click(screen.getByRole("button", { name: "Authorize" }));

    await waitFor(() => expect(assignMock).toHaveBeenCalledTimes(1));
    expect(assignMock).toHaveBeenCalledWith(`${REDIRECT}?code=cody_oc_x&state=st-1`);

    const decisionCall = calls.find(
      (call) => call.url === `${ENDPOINTS.mcp}/oauth/authorize` && call.init?.method === "POST",
    )!;
    expect((decisionCall.init?.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer user-jwt",
    );
    expect(JSON.parse(String(decisionCall.init?.body))).toEqual({
      client_id: "cody_client_test",
      redirect_uri: REDIRECT,
      state: "st-1",
      code_challenge: CHALLENGE,
      code_challenge_method: "S256",
      scope: "mcp",
      resource: ENDPOINTS.mcp,
      store_id: "store-2",
      decision: "approve",
    });
  });

  it("sends a denial when the user cancels", async () => {
    const { calls } = installFetch({});
    renderPage(signedInAuth());

    await screen.findByRole("combobox", { name: "Store" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(assignMock).toHaveBeenCalledTimes(1));
    expect(assignMock).toHaveBeenCalledWith(`${REDIRECT}?error=access_denied&state=st-1`);
    const decisionCall = calls.find(
      (call) => call.url === `${ENDPOINTS.mcp}/oauth/authorize` && call.init?.method === "POST",
    )!;
    const body = JSON.parse(String(decisionCall.init?.body));
    expect(body.decision).toBe("deny");
    expect(body.store_id).toBeUndefined();
  });

  it("refuses unknown clients and bad redirect URIs without contacting the server", async () => {
    installFetch({});
    window.history.replaceState({}, "", "/oauth/authorize?oauth_error=invalid_client");
    const first = renderPage(makeAuth());
    expect(
      await screen.findByText(/This application is not registered with COD YOU/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    first.unmount();

    window.history.replaceState({}, "", "/oauth/authorize?oauth_error=invalid_redirect_uri");
    renderPage(makeAuth());
    expect(
      await screen.findByText(/The redirect address in this request is not valid/),
    ).toBeInTheDocument();

    window.history.replaceState({}, "", consentSearch({ code_challenge: null }));
    renderPage(makeAuth());
    expect(
      (await screen.findAllByText(/This authorization request is incomplete/)).length,
    ).toBeGreaterThan(0);
  });

  it("surfaces server errors from the decision endpoint instead of redirecting", async () => {
    installFetch({
      decision: () =>
        new Response(
          JSON.stringify({
            error: "access_denied",
            error_description: "You do not have access to that store.",
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        ),
    });
    renderPage(signedInAuth());

    await screen.findByRole("combobox", { name: "Store" });
    fireEvent.click(screen.getByRole("button", { name: "Authorize" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You do not have access to that store.",
    );
    expect(assignMock).not.toHaveBeenCalled();
  });

  it("tells users with no linked store that nothing can be authorized", async () => {
    installFetch({
      stores: () =>
        new Response(JSON.stringify({ stores: [], user: { email: "new@example.com" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    });
    renderPage(signedInAuth());

    expect(
      await screen.findByText("No COD YOU store is linked to this account yet."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Authorize" })).toBeNull();
  });
});
