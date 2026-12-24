/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LANGUAGE_STORAGE_KEY } from "@/lib/i18n";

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
  it("keeps every designed section, field, and link from the HTML", () => {
    renderAuth();

    // Header
    expect(screen.getByRole("img", { name: "COD YOU" })).toBeInTheDocument();
    expect(screen.getAllByText("COD YOU").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /الرئيسية/i })[0]).toHaveAttribute("href", "/");

    // Main copy
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("سجّل دخولك الآن");
    expect(
      screen.getByText("أدر طلباتك وشحناتك مع 8 شركات توصيل جزائرية من واجهة واحدة."),
    ).toBeInTheDocument();

    // Google + divider
    expect(screen.getByRole("button", { name: /المتابعة بـ Google/i })).toBeInTheDocument();
    expect(screen.getByText("أو تسجيل الدخول بالبريد الإلكتروني")).toBeInTheDocument();

    // Form fields
    const email = screen.getByLabelText("البريد الإلكتروني");
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("dir", "ltr");
    expect(screen.getByText("كلمة المرور")).toBeInTheDocument();
    expect(screen.getByText("نسيت كلمة المرور؟").closest("a")).toHaveAttribute(
      "href",
      "/reset-password",
    );
    const password = document.querySelector('input[type="password"]') as HTMLInputElement | null;
    expect(password).not.toBeNull();
    expect(password).toHaveAttribute("dir", "ltr");

    // Field icons and remember-me checkbox
    expect(document.querySelectorAll("[data-auth-input-icon]")).toHaveLength(2);
    const remember = screen.getByRole("checkbox", {
      name: "تذكرني على هذا الجهاز لمدة 30 يومًا",
    });
    expect(remember).toBeChecked();
    expect(screen.getByText("تذكرني")).toBeInTheDocument();

    // Trust strip under the form
    expect(screen.getByLabelText("شواهد الثقة")).toBeInTheDocument();
    expect(screen.getByText("تشفير آمن")).toBeInTheDocument();
    expect(screen.getByText("58 ولاية")).toBeInTheDocument();
    expect(screen.getByText("8 شركات توصيل")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-auth-trust-item]")).toHaveLength(3);

    // Submit
    expect(screen.getByRole("button", { name: /دخول/i })).toBeInTheDocument();

    // Signup prompt
    expect(screen.getByText(/ليس لديك حساب؟/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "أنشئ متجرك مجانًا" })).toHaveAttribute(
      "href",
      "/signup",
    );

    // Footer
    expect(screen.getByText("اتصال مشفر وآمن 100%")).toBeInTheDocument();
    expect(screen.getByText("COD YOU © 2026")).toBeInTheDocument();

    // Carousel: 4 images, 4 dots, badge/title/desc, stat card
    expect(
      screen.getByRole("img", { name: "لوحة تحكم COD YOU ثلاثية الأبعاد" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "فريق تأكيد الطلبات في COD YOU" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "شبكة التوصيل عبر 58 ولاية جزائرية" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "حساب صافي الأرباح والتسويات" })).toBeInTheDocument();
    for (let i = 1; i <= 4; i++) {
      expect(screen.getByRole("button", { name: `الشريحة ${i}` })).toBeInTheDocument();
    }
    expect(screen.getByText("ربط فوري مع Meta CAPI و Google Sheets")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "تأكيد أسرع. مرتجعات أقل. أرباح أوضح.",
    );
    expect(
      screen.getByText(
        "كل ما يحتاجه التاجر الجزائري لإدارة التجارة الإلكترونية بالدفع عند الاستلام باحترافية.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("+4,200")).toBeInTheDocument();
    expect(screen.getByText("متجر نشط في الجزائر")).toBeInTheDocument();

    // Logistics overlays added on top of the carousel image.
    expect(screen.getByLabelText("حالة الطلب")).toBeInTheDocument();
    expect(screen.getByText("طلب جديد")).toBeInTheDocument();
    expect(screen.getByText("تم التأكيد")).toBeInTheDocument();
    expect(screen.getByText("جاهز للشحن")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-login-status-card]")).toHaveLength(3);
    expect(document.querySelector("[data-login-route-lines]")).not.toBeNull();
    expect(document.querySelector('[data-slide-dot="0"] .login-slide-progress')).not.toBeNull();
  });

  it("switches carousel content when a slide dot is clicked", () => {
    renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "الشريحة 2" }));
    expect(screen.getByText("تأكيد الطلبات بالذكاء التلقائي")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "فريق تأكيد متكامل في واجهة واحدة.",
    );
  });

  it("pauses carousel autoplay after a dot is clicked", () => {
    vi.useFakeTimers();
    try {
      renderAuth();

      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByText("تأكيد الطلبات بالذكاء التلقائي")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "الشريحة 3" }));
      expect(screen.getByText("تغطية 58 ولاية مع 8 شركات توصيل")).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(8000);
      });
      expect(screen.getByText("تغطية 58 ولاية مع 8 شركات توصيل")).toBeInTheDocument();
      expect(document.querySelector('[data-slide-dot="2"] .login-slide-progress')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows inline validation and toggles remember me", () => {
    renderAuth();

    fireEvent.click(screen.getByRole("button", { name: /دخول/i }));

    expect(screen.getByText("البريد الإلكتروني مطلوب")).toBeInTheDocument();
    expect(screen.getByText("كلمة المرور مطلوبة")).toBeInTheDocument();
    const email = screen.getByLabelText("البريد الإلكتروني");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "auth-email-error");

    fireEvent.change(email, { target: { value: "not-an-email" } });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: /دخول/i }));

    expect(screen.getByText("بريد إلكتروني غير صالح")).toBeInTheDocument();
    expect(screen.queryByText("كلمة المرور مطلوبة")).toBeNull();

    const remember = screen.getByRole("checkbox", {
      name: "تذكرني على هذا الجهاز لمدة 30 يومًا",
    });
    fireEvent.click(remember);
    expect(remember).not.toBeChecked();
  });

  it("renders right-to-left for Arabic", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "ar");
    renderAuth();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
  });
});
