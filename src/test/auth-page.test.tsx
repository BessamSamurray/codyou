/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { BRAND_NAME } from "@/lib/coddz";
import { LANGUAGE_STORAGE_KEY, TRANSLATIONS } from "@/lib/i18n";

const navigateMock = vi.fn();

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => navigateMock,
    Link: ({ children, to, activeProps: _activeProps, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/integrations/supabase/client", () => {
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    limit: () => chain,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (resolve: any) => resolve({ data: [], error: null }),
  };
  return {
    supabase: {
      from: () => chain,
      auth: {
        getUser: () => Promise.resolve({ data: { user: null }, error: null }),
        signInWithPassword: () => Promise.resolve({ data: { user: null }, error: null }),
        signInWithOAuth: () => Promise.resolve({ error: null }),
        resend: () => Promise.resolve({ error: null }),
      },
    },
  };
});

import { Route as AuthRoute } from "@/routes/auth";

const ARABIC = /[\u0600-\u06ff]/;

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    loading: false,
    storeLoaded: false,
    storeId: null,
    storeName: null,
    storeWilaya: null,
    onboardingCompleted: false,
    onboardingStep: 0,
    signOut: async () => {},
    refreshStore: async () => {},
    ...overrides,
  };
}

function renderAuth(auth = makeAuth()) {
  const AuthComponent = AuthRoute.options.component!;
  return render(
    <LanguageProvider>
      <AuthContext.Provider value={auth}>
        <AuthComponent />
      </AuthContext.Provider>
    </LanguageProvider>,
  );
}

beforeEach(() => {
  navigateMock.mockReset();
  window.localStorage.clear();
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
});

describe("AuthPage Stitch design", () => {
  it("keeps every designed section, field, and link", () => {
    renderAuth();
    const t = TRANSLATIONS.ar.auth;

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.welcomeTitle);
    expect(screen.getByText(t.welcomeSubtitle)).toBeInTheDocument();
    expect(screen.getByText(t.brandTagline)).toBeInTheDocument();
    expect(screen.getByText(t.asideBadge)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(t.asideTitle);
    expect(screen.getByText(t.asideSubtitle)).toBeInTheDocument();

    expect(screen.getByRole("button", { name: t.continueWithGoogle })).toBeInTheDocument();
    expect(screen.getByText(t.orEmail)).toBeInTheDocument();
    expect(screen.getByLabelText(t.email)).toHaveAttribute("id", "auth-email");
    expect(screen.getByLabelText(t.password)).toHaveAttribute("id", "auth-password");
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByRole("button", { name: t.signInToDashboard })).toBeInTheDocument();

    const forgot = screen.getByRole("link", { name: t.forgotLink });
    expect(forgot).toHaveAttribute("href", "/reset-password");
    const signup = screen.getByRole("link", { name: t.createStoreFree });
    expect(signup).toHaveAttribute("href", "/signup");
    expect(screen.getByText(t.noMerchantAccount)).toBeInTheDocument();
    expect(screen.getByText(t.secureConnection)).toBeInTheDocument();
    expect(screen.getByText(t.copyright)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: new RegExp(t.backHome) })[0]).toHaveAttribute(
      "href",
      "/",
    );

    for (const title of [t.valueFasterTitle, t.valueWilayasTitle, t.valueProfitsTitle]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    for (const description of [t.valueFasterDesc, t.valueWilayasDesc, t.valueProfitsDesc]) {
      expect(screen.getByText(description)).toBeInTheDocument();
    }
    expect(screen.getByRole("img", { name: t.asideIllustrationAlt })).toBeInTheDocument();
  });

  it("uses the Stitch logo asset from public", () => {
    renderAuth();
    const logo = screen.getByRole("img", { name: `${BRAND_NAME} logo` });
    const src = logo.getAttribute("src");
    expect(src).toBe("/images/stitch/logo.svg");
    expect(existsSync(resolve(process.cwd(), "public", "images/stitch/logo.svg"))).toBe(true);
  });

  it.each([
    ["fr", "ltr"],
    ["en", "ltr"],
  ] as const)("renders the %s copy without Arabic", (lang, dir) => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    renderAuth();
    const t = TRANSLATIONS[lang].auth;

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.welcomeTitle);
    expect(screen.getByText(t.asideTitle)).toBeInTheDocument();
    expect(screen.getByText(t.secureConnection)).toBeInTheDocument();
    expect(document.documentElement.dir).toBe(dir);
    expect(document.body.textContent ?? "").not.toMatch(ARABIC);
  });

  it("renders the Arabic page right-to-left", () => {
    renderAuth();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.body.textContent ?? "").toMatch(ARABIC);
  });
});
