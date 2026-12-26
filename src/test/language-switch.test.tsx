import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/hooks/language-provider";
import { LANGUAGE_STORAGE_KEY } from "@/lib/i18n";
import { setLang, useLanguage } from "@/hooks/use-language";

function LanguageProbe() {
  const { lang, t } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="text">{t.common.loading}</span>
    </div>
  );
}

afterEach(() => {
  window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("language switching", () => {
  it("updates the UI after the lazy bundle loads", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "ar");

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    expect(screen.getByTestId("lang")).toHaveTextContent("ar");
    expect(screen.getByTestId("text")).toHaveTextContent("جارٍ التحميل...");

    act(() => {
      setLang("en");
    });

    await waitFor(() => expect(screen.getByTestId("lang")).toHaveTextContent("en"));
    await waitFor(() => expect(screen.getByTestId("text")).toHaveTextContent("Loading..."));
  });
});
