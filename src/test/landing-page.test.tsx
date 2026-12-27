import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { LandingPage } from "@/components/landing-page";
import { LANDING_COPY } from "@/components/landing/apple/copy";
import { LANGUAGE_STORAGE_KEY } from "@/lib/i18n";

type LinkProps = ComponentProps<"a"> & { to?: unknown; activeProps?: unknown };

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({ children, to, activeProps: _activeProps, ...rest }: LinkProps) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

const ARABIC = /[\u0600-\u06ff]/;

function renderLanding() {
  return render(
    <LanguageProvider>
      <LandingPage />
    </LanguageProvider>,
  );
}

function byId<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
}

function activeHeroSlide() {
  return document.querySelector(".hero-slide.is-active")?.getAttribute("data-hero-slide");
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
  document.body.style.overflow = "";
});

describe("LandingPage Stitch design", () => {
  it("keeps every designed section and item", () => {
    renderLanding();
    const copy = LANDING_COPY.ar;

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.hero.t2);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.hero.t3);
    expect(screen.getByText(copy.ribbon.t1)).toBeInTheDocument();
    expect(screen.getByText(copy.hero.t1)).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: copy.header.t1 });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["#features", "#workflow", "#carriers", "#wilaya-map", "#calculator", "#pricing"]);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
    expect(document.querySelector('header a[href="/auth"]')).not.toBeNull();
    expect(document.querySelector('header a[href="/signup"]')).not.toBeNull();

    const metrics = byId("keynoteMetrics");
    expect(within(metrics).getByText("+1,850")).toBeInTheDocument();
    expect(within(metrics).getByText("92.4%")).toBeInTheDocument();
    expect(within(metrics).getByText("12")).toBeInTheDocument();
    expect(within(metrics).getByText("4.2x")).toBeInTheDocument();
    for (const label of [copy.metrics.t3, copy.metrics.t4, copy.metrics.t5, copy.metrics.t6]) {
      expect(within(metrics).getByText(label)).toBeInTheDocument();
    }

    expect(screen.getByRole("heading", { level: 2, name: copy.promos.t2 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: copy.promos.t13 })).toBeInTheDocument();
    expect(document.querySelector('a[href="/confirmation"]')).not.toBeNull();
    expect(document.querySelector('a[href="/analytics"]')).not.toBeNull();

    const features = byId("features");
    expect(features.querySelectorAll("article")).toHaveLength(9);
    for (const title of [
      copy.features.t4,
      copy.features.t11,
      copy.features.t15,
      copy.features.t20,
      copy.features.t24,
      copy.features.t28,
      copy.features.t30,
      copy.features.t33,
      copy.features.t39,
    ]) {
      expect(within(features).getByRole("heading", { level: 3, name: title })).toBeInTheDocument();
    }
    expect(features.querySelector('[role="button"][data-open-carriers]')).not.toBeNull();
    expect(features.querySelector('[role="button"][data-open-integrations]')).not.toBeNull();

    const workflow = byId("workflow");
    expect(workflow.querySelectorAll("article")).toHaveLength(3);
    for (const title of [copy.workflow.t4, copy.workflow.t6, copy.workflow.t8]) {
      expect(within(workflow).getByRole("heading", { level: 3, name: title })).toBeInTheDocument();
    }

    const tools = byId("connected-tools");
    expect(tools).toHaveAttribute("dir", "rtl");
    expect(
      within(tools).getByRole("heading", { level: 2, name: copy.connectedTools.t2 }),
    ).toBeInTheDocument();
    expect(tools.querySelectorAll("article")).toHaveLength(3);
    expect(tools.querySelector('a[href="#carriers"]')).not.toBeNull();
    expect(tools.querySelector('a[href="#workflow"]')).not.toBeNull();
    expect(tools.querySelector('a[href="#pricing"]')).not.toBeNull();

    const carriers = byId("carriers");
    const carrierButtons = carriers.querySelectorAll("[data-open-carriers][data-carrier-id]");
    expect(carrierButtons).toHaveLength(24);
    const carrierIds = Array.from(
      new Set(Array.from(carrierButtons).map((button) => button.getAttribute("data-carrier-id"))),
    ).sort();
    expect(carrierIds).toEqual(
      [
        "dhd",
        "ecom",
        "ecotrack",
        "guepex",
        "maystro",
        "noest",
        "osen",
        "procolis",
        "terminal",
        "yalidine",
        "zimou",
        "zrexpress",
      ].sort(),
    );
    for (const name of [
      "Yalidine",
      "ZR Express",
      "DHD",
      "Noest",
      "Maystro",
      "Ecotrack",
      "Guepex",
      "Procolis",
      "Zimou Express",
      "OSEN Logistic",
      "Ecom Delivery",
      "Terminal One",
    ]) {
      expect(within(carriers).getByRole("img", { name })).toBeInTheDocument();
    }
    expect(
      carriers.querySelector("button[data-open-carriers]:not([data-carrier-id])"),
    ).not.toBeNull();

    expect(within(byId("wilaya-map")).getByRole("img", { name: copy.map.t18 })).toBeInTheDocument();
    const hubs = byId("wilaya-map").querySelectorAll("[data-hub]");
    expect(hubs).toHaveLength(5);
    expect(byId("wilaya-map").querySelector('[data-hub="algiers"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(byId("hubCardTitle")).toHaveTextContent(copy.map.t31);
    expect(byId("hubCardHome")).toHaveTextContent(copy.map.t6);
    expect(byId("hubCardDesk")).toHaveTextContent(copy.map.t33);
    expect(within(byId("wilaya-map")).getByText(copy.map.t30)).toBeInTheDocument();

    fireEvent.click(byId("wilaya-map").querySelector('[data-hub="tamanrasset"]')!);
    expect(byId("hubCardTitle")).toHaveTextContent(copy.map.hubTitleTamanrasset);
    expect(byId("hubCardDesk")).toHaveTextContent(copy.map.hubDesk800);
    expect(byId("wilaya-map").querySelector('[data-hub="tamanrasset"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(byId("wilaya-map").querySelector('[data-hub="algiers"]')).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    fireEvent.click(document.querySelector('[data-pin="oran"]')!);
    expect(byId("hubCardTitle")).toHaveTextContent(copy.map.hubTitleOran);
    expect(document.querySelector('[data-pin="oran"]')).toHaveClass("is-active");
    expect(document.querySelector('[data-pin="tamanrasset"]')).not.toHaveClass("is-active");

    const calc = copy.calculator;
    const ordersInput = screen.getByLabelText(calc.ordersLabel) as HTMLInputElement;
    expect(ordersInput.value).toBe("40");
    expect(screen.getByText(`40 ${calc.orderSuffix}`)).toBeInTheDocument();
    expect(screen.getByText((796 * 1200).toLocaleString("en-US"))).toBeInTheDocument();
    expect(screen.getByText(`796 ${calc.parcelSuffix}`)).toBeInTheDocument();
    expect(screen.getByText(`172,800 ${calc.currency}`)).toBeInTheDocument();

    fireEvent.change(ordersInput, { target: { value: "100" } });
    expect(ordersInput.value).toBe("100");
    expect(screen.getByText((1989 * 1200).toLocaleString("en-US"))).toBeInTheDocument();
    expect(screen.getByText(`1,989 ${calc.parcelSuffix}`)).toBeInTheDocument();
    expect(screen.getByText(`432,000 ${calc.currency}`)).toBeInTheDocument();

    const pricing = byId("pricing");
    expect(pricing.querySelectorAll("article")).toHaveLength(3);
    for (const plan of ["Starter", "Pro", "Business"]) {
      expect(within(pricing).getByRole("heading", { level: 3, name: plan })).toBeInTheDocument();
    }
    expect(pricing.querySelectorAll('a[href="/signup"]')).toHaveLength(3);

    expect(screen.getByText(copy.footer.t2)).toBeInTheDocument();
    expect(document.querySelectorAll("video")).toHaveLength(0);
  }, 20000);

  it("switches hero slides from the tab buttons", () => {
    renderLanding();
    const hero = LANDING_COPY.ar.hero;
    const tabs = within(screen.getByRole("tablist", { name: hero.t7 })).getAllByRole("tab");

    expect(tabs.map((tab) => tab.textContent)).toEqual([hero.t8, hero.t9, hero.t10, hero.t11]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(document.querySelectorAll("[data-hero-slide]")).toHaveLength(4);
    expect(document.querySelector('[data-hero-slide="0"]')).toHaveClass("is-active");

    fireEvent.click(tabs[2]!);
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-selected", "false");
    expect(document.querySelector('[data-hero-slide="2"]')).toHaveClass("is-active");
    expect(document.querySelector('[data-hero-slide="0"]')).toHaveClass("is-exiting");
    expect(document.querySelector('[data-hero-slide="1"]')).toHaveClass("is-waiting");
    expect(byId("heroProgressFill").className).toContain("hero-progress-fill");
  });

  it("auto-rotates hero slides and pauses while hovered", () => {
    vi.useFakeTimers();
    try {
      renderLanding();
      const showcase = byId("heroShowcase");
      expect(activeHeroSlide()).toBe("0");

      act(() => {
        vi.advanceTimersByTime(3800);
      });
      expect(activeHeroSlide()).toBe("1");

      fireEvent.mouseEnter(showcase);
      expect(byId("heroProgressFill").className).toContain("is-paused");
      act(() => {
        vi.advanceTimersByTime(12000);
      });
      expect(activeHeroSlide()).toBe("1");

      fireEvent.mouseLeave(showcase);
      expect(byId("heroProgressFill").className).not.toContain("is-paused");
      act(() => {
        vi.advanceTimersByTime(3800);
      });
      expect(activeHeroSlide()).toBe("2");
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the carrier and integration modals from cards and closes them", () => {
    renderLanding();
    expect(document.getElementById("carriersModal")).toBeNull();
    expect(document.getElementById("integrationsModal")).toBeNull();
    expect(document.querySelectorAll("[data-carrier-card]")).toHaveLength(0);

    fireEvent.click(
      document.querySelector('#carriers [data-open-carriers][data-carrier-id="yalidine"]')!,
    );
    const carriersModal = byId("carriersModal");
    expect(carriersModal.querySelectorAll("[data-carrier-card]")).toHaveLength(12);
    expect(carriersModal.querySelector('[data-carrier-card="yalidine"]')!.className).toContain(
      "ring-2",
    );
    expect(carriersModal.querySelector('[data-carrier-card="zrexpress"]')!.className).not.toContain(
      "ring-2",
    );
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.getElementById("carriersModal")).toBeNull();
    expect(document.body.style.overflow).toBe("");

    const bentoCarriers = document.querySelector('#features [role="button"][data-open-carriers]')!;
    fireEvent.keyDown(bentoCarriers, { key: "Enter" });
    expect(byId("carriersModal").querySelectorAll(".ring-2")).toHaveLength(0);
    fireEvent.mouseDown(byId("carriersModal"));
    expect(document.getElementById("carriersModal")).toBeNull();

    fireEvent.click(
      document.querySelector("#carriers button[data-open-carriers]:not([data-carrier-id])")!,
    );
    fireEvent.click(byId("closeCarriersModal"));
    expect(document.getElementById("carriersModal")).toBeNull();

    expect(document.getElementById("integrationsModal")).toBeNull();
    const bentoIntegrations = document.querySelector(
      '#features [role="button"][data-open-integrations]',
    )!;
    fireEvent.click(bentoIntegrations);
    expect(byId("integrationsModal").querySelectorAll("img")).toHaveLength(12);
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.click(byId("closeIntegrationsModalFooter"));
    expect(document.getElementById("integrationsModal")).toBeNull();
    expect(document.body.style.overflow).toBe("");

    fireEvent.keyDown(bentoIntegrations, { key: " " });
    expect(byId("integrationsModal")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.getElementById("integrationsModal")).toBeNull();
  });

  it("uses only design assets that exist in public", () => {
    renderLanding();
    const collect = () =>
      Array.from(document.querySelectorAll("img"))
        .map((image) => image.getAttribute("src"))
        .filter((src): src is string => Boolean(src));

    const initial = [...new Set(collect())];
    expect(initial).toHaveLength(19);
    expect(initial).toEqual(
      expect.arrayContaining([
        "/images/landing/logo.svg",
        "/images/landing/shopify.svg",
        "/images/landing/carrier-yalidine.webp",
        "/images/landing/workflow-step-2.webp",
        "/images/landing/workflow-step-3.webp",
      ]),
    );

    fireEvent.click(document.querySelector('#features [role="button"][data-open-integrations]')!);
    const all = [...new Set(collect())];
    expect(all).toHaveLength(27);
    expect(all).toEqual(expect.arrayContaining(["/images/landing/zapier.svg"]));
    for (const src of all) {
      expect(src.startsWith("/images/landing/")).toBe(true);
      expect(existsSync(resolve(process.cwd(), "public", src.replace(/^\//, "")))).toBe(true);
    }
  });

  it.each([
    ["fr", "ltr"],
    ["en", "ltr"],
  ] as const)("renders the %s copy without Arabic", (lang, dir) => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    renderLanding();
    const copy = LANDING_COPY[lang];

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.hero.t2);
    expect(screen.getByText(copy.pricing.t2)).toBeInTheDocument();
    expect(byId("hubCardTitle")).toHaveTextContent(copy.map.t31);
    const tools = byId("connected-tools");
    expect(tools).toHaveAttribute("dir", dir);
    expect(
      within(tools).getByRole("heading", { level: 2, name: copy.connectedTools.t2 }),
    ).toBeInTheDocument();
    expect(
      within(tools).getByRole("heading", { level: 3, name: copy.connectedTools.t10 }),
    ).toBeInTheDocument();
    expect(within(tools).getByText(copy.connectedTools.t9)).toBeInTheDocument();
    expect(within(tools).getByText(copy.connectedTools.t24)).toBeInTheDocument();
    expect(document.documentElement.dir).toBe(dir);
    expect(document.body.textContent ?? "").not.toMatch(ARABIC);
  });

  it("renders the Arabic page right-to-left", () => {
    renderLanding();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.body.textContent ?? "").toMatch(ARABIC);
    const tools = byId("connected-tools");
    expect(tools).toHaveAttribute("dir", "rtl");
    expect(
      within(tools).getByRole("heading", { level: 2, name: LANDING_COPY.ar.connectedTools.t2 }),
    ).toBeInTheDocument();
    expect(within(tools).getByText(LANDING_COPY.ar.connectedTools.t23)).toBeInTheDocument();
  });
});
