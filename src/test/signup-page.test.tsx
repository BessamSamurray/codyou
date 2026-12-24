/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { BRAND_NAME, WILAYAS } from "@/lib/coddz";
import { LANGUAGE_STORAGE_KEY, TRANSLATIONS } from "@/lib/i18n";
import { SIGNUP_DRAFT_STORAGE_KEY } from "@/lib/signup-draft";

const navigateMock = vi.fn();
const mockState = vi.hoisted(() => ({
  signUpResult: {
    data: { user: null, session: null },
    error: null,
  } as any,
  signUpPayload: null as any,
}));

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
      storage: {
        from: () => ({
          upload: () => Promise.resolve({ error: null }),
          getPublicUrl: () => ({ data: { publicUrl: "" } }),
        }),
      },
      auth: {
        getUser: () => Promise.resolve({ data: { user: null }, error: null }),
        signInWithOAuth: () => Promise.resolve({ error: null }),
        signUp: (payload: any) => {
          mockState.signUpPayload = payload;
          return Promise.resolve(mockState.signUpResult);
        },
        updateUser: () => Promise.resolve({ error: null }),
      },
    },
  };
});

import { SignupWizard } from "@/components/signup-wizard";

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
    userRole: null,
    onboardingCompleted: false,
    onboardingStep: 0,
    signOut: async () => {},
    refreshStore: async () => {},
    ...overrides,
  };
}

function renderSignup(auth = makeAuth()) {
  return render(
    <LanguageProvider>
      <AuthContext.Provider value={auth}>
        <SignupWizard />
      </AuthContext.Provider>
    </LanguageProvider>,
  );
}

beforeEach(() => {
  navigateMock.mockReset();
  mockState.signUpResult = { data: { user: null, session: null }, error: null };
  mockState.signUpPayload = null;
  window.localStorage.clear();
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
});

describe("SignupWizard Stitch design", () => {
  it("keeps every designed step and step-one item", () => {
    renderSignup();
    const t = TRANSLATIONS.ar.signup;
    const auth = TRANSLATIONS.ar.auth;

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.step1Title);
    expect(screen.getByText(t.step1Eyebrow)).toBeInTheDocument();
    expect(screen.getByText(t.step1Desc)).toBeInTheDocument();
    expect(screen.getByText(t.haveAccount)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.google })).toBeInTheDocument();
    expect(screen.getByText(t.orPersonal)).toBeInTheDocument();

    expect(screen.getByLabelText(t.fullName)).toHaveAttribute("id", "signup-full-name");
    expect(screen.getByLabelText(t.phone)).toHaveAttribute("id", "signup-phone");
    expect(screen.getByLabelText(auth.email)).toHaveAttribute("id", "signup-email");
    expect(screen.getByLabelText(auth.password)).toHaveAttribute("id", "signup-password");
    expect(screen.getByRole("button", { name: t.nextStore })).toBeInTheDocument();

    for (const label of [t.stepAccount, t.stepStore, t.stepWilaya, t.stepCarriers, t.stepLaunch]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }

    expect(screen.getByText(t.aside1Pill)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: t.aside1Title })).toBeInTheDocument();
    expect(screen.getByText(t.aside1Desc)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: t.illus1Alt })).toBeInTheDocument();

    for (const title of [t.valueFastTitle, t.valuePickupTitle, t.valueFreeTitle]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    for (const description of [t.valueFastDesc, t.valuePickupDesc, t.valueFreeDesc]) {
      expect(screen.getByText(description)).toBeInTheDocument();
    }

    expect(screen.getByText(t.securityFooter)).toBeInTheDocument();
    expect(screen.getByText(auth.copyright)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: new RegExp(t.signIn) })[0]).toHaveAttribute(
      "href",
      "/auth",
    );
  });

  it("walks through store, wilaya, carriers, and launch review", () => {
    renderSignup();
    const t = TRANSLATIONS.ar.signup;
    const auth = TRANSLATIONS.ar.auth;

    fireEvent.change(screen.getByLabelText(t.fullName), {
      target: { value: "أمل بن علي" },
    });
    fireEvent.change(screen.getByLabelText(auth.email), {
      target: { value: "amel@example.com" },
    });
    fireEvent.change(screen.getByLabelText(auth.password), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: t.nextStore }));

    expect(screen.getByRole("heading", { level: 2, name: t.step2Title })).toBeInTheDocument();
    expect(screen.getByText(t.step2Eyebrow)).toBeInTheDocument();
    expect(screen.getByText(t.storeLogo)).toBeInTheDocument();
    expect(screen.getByText(t.storeLogoHint)).toBeInTheDocument();
    expect(screen.getByText(t.uploadLogo)).toBeInTheDocument();
    expect(screen.getByLabelText(auth.storeName)).toHaveAttribute("id", "signup-store-name");
    expect(screen.getByLabelText(new RegExp(t.storeDomain))).toHaveAttribute("id", "signup-domain");
    expect(screen.getByText(t.domainSuggestions)).toBeInTheDocument();
    for (const label of [
      t.categoryElectronics,
      t.categoryFashion,
      t.categoryBeauty,
      t.categoryHome,
    ]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByText(t.aside2Pill)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(auth.storeName), {
      target: { value: "بوتيك أمل" },
    });
    fireEvent.click(screen.getByRole("button", { name: t.nextWilaya }));

    expect(screen.getByText(t.step3Eyebrow)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: t.step3Title })).toBeInTheDocument();
    expect(screen.getByLabelText(t.wilaya)).toHaveAttribute("id", "signup-wilaya");
    expect(screen.getByLabelText(t.municipality)).toHaveAttribute("id", "signup-municipality");
    expect(screen.getByLabelText(t.pickupAddress)).toHaveAttribute("id", "signup-pickup");
    expect(screen.getByText(t.morningWindow)).toBeInTheDocument();
    expect(screen.getByText(t.eveningWindow)).toBeInTheDocument();
    expect(screen.getByText(t.aside3Pill)).toBeInTheDocument();

    const firstWilaya = WILAYAS[0]!;
    fireEvent.change(screen.getByLabelText(t.wilaya), {
      target: { value: `${firstWilaya.code} - ${firstWilaya.latin}` },
    });
    fireEvent.click(screen.getByRole("button", { name: t.nextCarriers }));

    expect(screen.getByText(t.step4Eyebrow)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: t.step4Title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.pickupWarehouse })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.pickupOffice })).toBeInTheDocument();
    for (const carrier of [
      "Yalidine",
      "ZR Express",
      "DHD",
      "Noest",
      "Maystro",
      "Ecotrack",
      "Guepex",
      "Procolis",
    ]) {
      expect(screen.getAllByText(carrier).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(t.carrierYalidineDesc)).toBeInTheDocument();
    expect(screen.getByText(t.carrierProcolisDesc)).toBeInTheDocument();
    expect(screen.getByText(t.aside4Pill)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("checkbox")[0]!);
    fireEvent.click(screen.getByRole("button", { name: t.nextLaunch }));

    expect(screen.getByText(t.step5Eyebrow)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: t.step5Title })).toBeInTheDocument();
    expect(screen.getByText("بوتيك أمل")).toBeInTheDocument();
    expect(screen.getByText(`${firstWilaya.code} - ${firstWilaya.latin}`)).toBeInTheDocument();
    expect(screen.getByText(t.summaryCarriers)).toBeInTheDocument();
    expect(screen.getByText("Yalidine")).toBeInTheDocument();
    expect(screen.getByText(t.confirmationEnabled)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.editCarriers })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.launch })).toBeInTheDocument();
    expect(screen.getByText(t.aside5Pill)).toBeInTheDocument();
  });

  it("saves the signup draft when email confirmation is required", async () => {
    mockState.signUpResult = { data: { user: { id: "user-1" }, session: null }, error: null };
    renderSignup();
    const t = TRANSLATIONS.ar.signup;
    const auth = TRANSLATIONS.ar.auth;

    fireEvent.change(screen.getByLabelText(t.fullName), {
      target: { value: "أمل بن علي" },
    });
    fireEvent.change(screen.getByLabelText(auth.email), {
      target: { value: "amel@example.com" },
    });
    fireEvent.change(screen.getByLabelText(auth.password), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: t.nextStore }));

    fireEvent.change(screen.getByLabelText(auth.storeName), {
      target: { value: "بوتيك أمل" },
    });
    expect(screen.getByLabelText(new RegExp(t.storeDomain))).toHaveValue("boutik-aml");
    fireEvent.click(screen.getByRole("button", { name: t.nextWilaya }));

    const firstWilaya = WILAYAS[0]!;
    fireEvent.change(screen.getByLabelText(t.wilaya), {
      target: { value: `${firstWilaya.code} - ${firstWilaya.latin}` },
    });
    fireEvent.click(screen.getByRole("button", { name: t.nextCarriers }));
    fireEvent.click(screen.getAllByRole("checkbox")[0]!);
    fireEvent.click(screen.getByRole("button", { name: t.nextLaunch }));
    fireEvent.click(screen.getByRole("button", { name: t.launch }));

    expect(await screen.findByText(t.savedForLater)).toBeInTheDocument();

    const draft = JSON.parse(
      window.localStorage.getItem(SIGNUP_DRAFT_STORAGE_KEY) ?? "{}",
    ) as Record<string, unknown>;
    expect(draft["storeName"]).toBe("بوتيك أمل");
    expect(draft["domain"]).toBe("boutik-aml");
    expect(draft["carriers"]).toEqual(["yalidine"]);
    expect(mockState.signUpPayload.options.data.store_slug).toBe("boutik-aml");
  });

  it("rejects a malformed store domain before leaving step two", () => {
    renderSignup();
    const t = TRANSLATIONS.ar.signup;
    const auth = TRANSLATIONS.ar.auth;

    fireEvent.change(screen.getByLabelText(t.fullName), {
      target: { value: "أمل بن علي" },
    });
    fireEvent.change(screen.getByLabelText(auth.email), {
      target: { value: "amel@example.com" },
    });
    fireEvent.change(screen.getByLabelText(auth.password), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: t.nextStore }));

    fireEvent.change(screen.getByLabelText(auth.storeName), {
      target: { value: "متجر" },
    });
    fireEvent.change(screen.getByLabelText(new RegExp(t.storeDomain)), {
      target: { value: "!!!" },
    });
    fireEvent.click(screen.getByRole("button", { name: t.nextWilaya }));

    expect(screen.getByRole("alert")).toHaveTextContent(t.domainInvalid);
    expect(screen.getByRole("heading", { level: 2, name: t.step2Title })).toBeInTheDocument();
  });

  it("uses the Stitch logo and carrier assets from public", () => {
    renderSignup();
    const logo = screen.getByRole("img", { name: `${BRAND_NAME} logo` });
    expect(logo.getAttribute("src")).toBe("/images/stitch/logo.svg");
    expect(existsSync(resolve(process.cwd(), "public", "images/stitch/logo.svg"))).toBe(true);
    for (const asset of [
      "carrier-yalidine.png",
      "carrier-zr-express.png",
      "carrier-dhd.png",
      "carrier-noest.png",
      "carrier-maystro.png",
      "carrier-ecotrack.png",
      "carrier-guepex.png",
      "carrier-procolis.png",
    ]) {
      expect(existsSync(resolve(process.cwd(), "public", "images/stitch", asset))).toBe(true);
    }
  });

  it.each([
    ["fr", "ltr"],
    ["en", "ltr"],
  ] as const)("renders the %s copy without Arabic", (lang, dir) => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    renderSignup();
    const t = TRANSLATIONS[lang].signup;

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.step1Title);
    expect(screen.getByText(t.step1Eyebrow)).toBeInTheDocument();
    expect(screen.getByText(t.aside1Title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.nextStore })).toBeInTheDocument();
    expect(document.documentElement.dir).toBe(dir);
    expect(document.body.textContent ?? "").not.toMatch(ARABIC);
  });

  it("renders the Arabic page right-to-left", () => {
    renderSignup();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.body.textContent ?? "").toMatch(ARABIC);
  });
});
