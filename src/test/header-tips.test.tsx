import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeaderTips } from "@/components/header-tips";
import { HEADER_TIPS, getHeaderTips } from "@/lib/header-tips";

vi.mock("@/hooks/use-language", () => ({
  useLanguage: () => ({ lang: "ar", setLang: vi.fn(), t: {}, dir: "rtl" }),
}));

describe("header tips", () => {
  const firstTip = HEADER_TIPS.ar[0]!;
  const secondTip = HEADER_TIPS.ar[1]!;
  const thirdTip = HEADER_TIPS.ar[2]!;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns localized tips with an Arabic fallback", () => {
    expect(getHeaderTips("en")).toEqual(HEADER_TIPS.en);
    expect(getHeaderTips("fr")).toEqual(HEADER_TIPS.fr);
    expect(getHeaderTips(undefined)).toBe(HEADER_TIPS.ar);
    expect(getHeaderTips("ar").length).toBeGreaterThan(1);
  });

  it("renders the first tip with a lightbulb icon", () => {
    render(<HeaderTips />);
    expect(screen.getByText(firstTip)).toBeInTheDocument();
    expect(screen.getByText("lightbulb")).toBeInTheDocument();
  });

  it("rotates to the next tip every 6 seconds", () => {
    render(<HeaderTips />);
    expect(screen.getByText(firstTip)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByText(secondTip)).toBeInTheDocument();
    expect(screen.queryByText(firstTip)).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByText(thirdTip)).toBeInTheDocument();
  });

  it("wraps around after the last tip", () => {
    render(<HeaderTips />);
    const tips = HEADER_TIPS.ar;

    act(() => {
      vi.advanceTimersByTime(6000 * tips.length);
    });
    expect(screen.getByText(firstTip)).toBeInTheDocument();
  });
});
