import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { LandingPage } from "@/components/landing-page";
import { LANGUAGE_STORAGE_KEY, TRANSLATIONS } from "@/lib/i18n";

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

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
});

describe("LandingPage Stitch design", () => {
  it("keeps every designed section and item", () => {
    renderLanding();
    const t = TRANSLATIONS.ar.landing;

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      `${t.heroTitlePrefix} ${t.heroTitleAccent} ${t.heroTitleSuffix}`,
    );
    expect(screen.getByText(t.spotlightConfirmationTitle)).toBeInTheDocument();
    expect(screen.getByText(t.spotlightFinanceTitle)).toBeInTheDocument();
    expect(within(screen.getByTestId("feature-spotlights")).getAllByRole("article")).toHaveLength(
      2,
    );
    expect(within(screen.getByTestId("feature-cards")).getAllByRole("article")).toHaveLength(9);

    expect(within(screen.getByTestId("workflow-steps")).getAllByRole("article")).toHaveLength(3);
    for (const title of [t.stepConnect, t.stepConfirm, t.stepTrack]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }

    expect(within(screen.getByTestId("carrier-grid")).getAllByRole("img")).toHaveLength(8);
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
      expect(screen.getByRole("img", { name: carrier })).toBeInTheDocument();
    }

    expect(within(screen.getByTestId("pricing-plans")).getAllByRole("article")).toHaveLength(3);
    for (const plan of ["Starter", "Pro", "Business"]) {
      expect(screen.getByText(plan)).toBeInTheDocument();
    }

    expect(screen.getByTestId("wilaya-coverage-map")).toHaveAttribute("aria-label", t.mapAriaLabel);
    expect(screen.getByText(`16 · ${t.cityAlgiers}`)).toBeInTheDocument();
    expect(screen.getByText(`11 · ${t.cityTamanrasset}`)).toBeInTheDocument();
    expect(screen.getByText(t.mapCalloutWilayas)).toBeInTheDocument();
    expect(screen.getByText(t.mapCalloutMunicipalities)).toBeInTheDocument();
    expect(screen.getByText(t.ctaHeading)).toBeInTheDocument();
  }, 20000);

  it("renders the three ways app cards as CSS scenes without video", () => {
    renderLanding();
    const t = TRANSLATIONS.ar.landing;
    const ways = screen.getByTestId("ways-cards");

    expect(screen.getByRole("heading", { level: 2, name: t.waysHeading })).toBeInTheDocument();
    expect(within(ways).getAllByRole("listitem")).toHaveLength(3);
    expect(within(ways).getAllByRole("article")).toHaveLength(3);
    for (const title of [t.waysCard1Title, t.waysCard2Title, t.waysCard3Title]) {
      expect(within(ways).getByRole("heading", { level: 3, name: title })).toBeInTheDocument();
    }
    expect(within(ways).getByRole("link", { name: t.waysLinkCarriers })).toHaveAttribute(
      "href",
      "#carriers",
    );
    expect(within(ways).getByRole("link", { name: t.waysLinkWorkflow })).toHaveAttribute(
      "href",
      "#workflow",
    );
    expect(within(ways).getByRole("link", { name: t.waysLinkStart })).toHaveAttribute(
      "href",
      "/signup",
    );
    expect(document.querySelectorAll("video")).toHaveLength(0);
  });

  it("uses only design assets that exist in public", () => {
    renderLanding();
    const sources = Array.from(document.querySelectorAll("img"))
      .map((image) => image.getAttribute("src"))
      .filter((src): src is string => Boolean(src));
    const unique = [...new Set(sources)];

    expect(unique).toHaveLength(16);
    for (const src of unique) {
      expect(src.startsWith("/images/stitch/")).toBe(true);
      expect(existsSync(resolve(process.cwd(), "public", src.replace(/^\//, "")))).toBe(true);
    }
    expect(unique).toEqual(
      expect.arrayContaining([
        "/images/stitch/hero-dashboard.png",
        "/images/stitch/spotlight-confirmation.png",
        "/images/stitch/spotlight-finance.png",
        "/images/stitch/workflow-connect.png",
        "/images/stitch/workflow-confirm.png",
        "/images/stitch/workflow-track.png",
        "/images/stitch/cta-network.png",
      ]),
    );
  });

  it.each([
    ["fr", "ltr"],
    ["en", "ltr"],
  ] as const)("renders the %s copy without Arabic", (lang, dir) => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    renderLanding();
    const t = TRANSLATIONS[lang].landing;

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      `${t.heroTitlePrefix} ${t.heroTitleAccent} ${t.heroTitleSuffix}`,
    );
    expect(screen.getByText(t.spotlightConfirmationTitle)).toBeInTheDocument();
    expect(screen.getByText(t.ctaHeading)).toBeInTheDocument();
    expect(document.documentElement.dir).toBe(dir);
    expect(document.body.textContent ?? "").not.toMatch(ARABIC);
  });

  it("renders the Arabic page right-to-left", () => {
    renderLanding();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.body.textContent ?? "").toMatch(ARABIC);
  });
});
