/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { saveSignupDraft } from "@/lib/signup-draft";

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
    update: () => chain,
    upsert: () => Promise.resolve({ error: null }),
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
        updateUser: () => Promise.resolve({ error: null }),
      },
    },
  };
});

import { OnboardingWizard } from "@/components/onboarding-wizard";

function makeUser(metadata: Record<string, unknown>): NonNullable<AuthContextValue["user"]> {
  return {
    id: "user-1",
    email: "amel@example.com",
    user_metadata: metadata,
  } as unknown as NonNullable<AuthContextValue["user"]>;
}

function makeAuth(
  user: NonNullable<AuthContextValue["user"]>,
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    user,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "store-1",
    storeName: "متجري",
    storeWilaya: null,
    userRole: null,
    onboardingCompleted: false,
    onboardingStep: 0,
    signOut: async () => {},
    refreshStore: async () => {},
    ...overrides,
  };
}

function renderOnboarding(auth: AuthContextValue) {
  return render(
    <LanguageProvider>
      <AuthContext.Provider value={auth}>
        <OnboardingWizard />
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

describe("OnboardingWizard signup prefill", () => {
  it("restores the pending signup draft for the same account", async () => {
    saveSignupDraft({
      email: "amel@example.com",
      storeName: "بوتيك أمل",
      domain: "boutik-aml",
      category: "fashion",
      wilaya: "16 - Alger",
      municipality: "باب الزوار",
      pickupAddress: "حي 05 جويلية",
      pickupMode: "warehouse",
      carriers: ["yalidine"],
      savedAt: Date.now(),
    });

    renderOnboarding(makeAuth(makeUser({ store_name: "اسم قديم" })));

    expect(await screen.findByDisplayValue("بوتيك أمل")).toBeInTheDocument();
    expect(screen.getByDisplayValue("16 - Alger")).toBeInTheDocument();
  });

  it("falls back to auth metadata after confirmation on another device", async () => {
    renderOnboarding(
      makeAuth(
        makeUser({
          store_name: "متجر الواحة",
          wilaya: "31 - Oran",
          carriers: ["zrexpress"],
          phone: "+213551234567",
        }),
      ),
    );

    expect(await screen.findByDisplayValue("متجر الواحة")).toBeInTheDocument();
    expect(screen.getByDisplayValue("31 - Oran")).toBeInTheDocument();
  });
});
