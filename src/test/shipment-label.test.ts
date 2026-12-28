import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invokeMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invokeMock(...args) },
  },
}));

import {
  canRefreshShipmentLabel,
  dataUrlToObjectUrl,
  openShipmentLabel,
  resolveShipmentLabelUrl,
} from "@/lib/shipment-label";

const FRESH_URL =
  "https://files.zrexpress.app/pre-upload/t/bordereau_18-TRACK-ZR_ABC.html?se=2030-01-01T00%3A00%3A00Z&sig=x";
const EXPIRED_URL =
  "https://files.zrexpress.app/pre-upload/t/bordereau_18-TRACK-ZR_ABC.html?se=2020-01-01T00%3A00%3A00Z&sig=x";

let popup: {
  opener: unknown;
  closed: boolean;
  location: { replace: ReturnType<typeof vi.fn> };
  close: ReturnType<typeof vi.fn>;
};
let openSpy: ReturnType<typeof vi.spyOn>;
let createObjectURL: ReturnType<typeof vi.fn>;
let revokeObjectURL: ReturnType<typeof vi.fn>;

beforeEach(() => {
  invokeMock.mockReset();
  popup = {
    opener: "opener",
    closed: false,
    location: { replace: vi.fn() },
    close: vi.fn(),
  };
  openSpy = vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
  createObjectURL = vi.fn(() => "blob:mock-label");
  revokeObjectURL = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    value: createObjectURL,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    value: revokeObjectURL,
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  openSpy.mockRestore();
  vi.useRealTimers();
});

describe("shipment label helpers", () => {
  it("only treats known carrier shipments with an id as refreshable", () => {
    expect(canRefreshShipmentLabel({ id: "s1", carrier_key: "zrexpress" })).toBe(true);
    expect(canRefreshShipmentLabel({ id: "s1", carrier_key: "zimou" })).toBe(true);
    expect(canRefreshShipmentLabel({ id: null, carrier_key: "zrexpress" })).toBe(false);
    expect(canRefreshShipmentLabel({ id: "s1", carrier_key: null })).toBe(false);
    expect(canRefreshShipmentLabel({ id: "s1", carrier_key: "yalidine" })).toBe(false);
  });

  it("refreshes carrier labels through the carrier-label function", async () => {
    invokeMock.mockResolvedValue({ data: { label_url: FRESH_URL, refreshed: true }, error: null });
    const url = await resolveShipmentLabelUrl(
      { id: "s1", carrier_key: "zrexpress", label_url: EXPIRED_URL },
      "store-1",
    );
    expect(url).toBe(FRESH_URL);
    expect(invokeMock).toHaveBeenCalledWith("carrier-label", {
      body: { store_id: "store-1", shipment_id: "s1" },
    });
  });

  it("keeps stored labels for manual shipments without calling the function", async () => {
    const url = await resolveShipmentLabelUrl(
      { id: "s1", carrier_key: null, label_url: "https://example.test/label.pdf" },
      "store-1",
    );
    expect(url).toBe("https://example.test/label.pdf");
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("does not open an expired stored URL when refreshing fails", async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error("failed") });
    await expect(
      resolveShipmentLabelUrl({ id: "s1", carrier_key: "zrexpress", label_url: EXPIRED_URL }, "s"),
    ).resolves.toBeNull();

    const freshStored = await resolveShipmentLabelUrl(
      { id: "s1", carrier_key: "zrexpress", label_url: FRESH_URL },
      "s",
    );
    expect(freshStored).toBe(FRESH_URL);
  });

  it("decodes base64 data URLs into typed blobs", () => {
    dataUrlToObjectUrl("data:application/pdf;base64,JVBERi0xLjQ=");
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(0);

    dataUrlToObjectUrl("data:text/plain;charset=utf-8,hello%20world");
    const textBlob = createObjectURL.mock.calls[1]?.[0] as Blob;
    expect(textBlob.type).toBe("text/plain;charset=utf-8");
  });

  it("opens the tab synchronously and navigates it to the refreshed label", async () => {
    invokeMock.mockResolvedValue({ data: { label_url: FRESH_URL, refreshed: true }, error: null });

    await openShipmentLabel(
      { id: "s1", carrier_key: "zrexpress", label_url: EXPIRED_URL },
      "store-1",
    );

    expect(openSpy).toHaveBeenCalledWith("about:blank", "_blank");
    expect(popup.opener).toBeNull();
    expect(popup.location.replace).toHaveBeenCalledWith(FRESH_URL);
    expect(popup.close).not.toHaveBeenCalled();
  });

  it("opens HTML carrier labels directly instead of forcing them into a PDF blob", async () => {
    await openShipmentLabel(
      { id: "s1", carrier_key: "zrexpress", label_url: FRESH_URL },
      "store-1",
    );
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(popup.location.replace).toHaveBeenCalledWith(FRESH_URL);
  });

  it("converts data: PDF labels to blob URLs before navigating", async () => {
    const dataUrl = "data:application/pdf;base64,JVBERi0xLjQ=";
    await openShipmentLabel({ id: "s1", carrier_key: null, label_url: dataUrl }, "store-1");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(popup.location.replace).toHaveBeenCalledWith("blob:mock-label");
  });

  it("closes the popup and rejects when no label can be resolved", async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error("failed") });
    await expect(
      openShipmentLabel({ id: "s1", carrier_key: "zrexpress", label_url: EXPIRED_URL }, "store-1"),
    ).rejects.toThrow("label unavailable");
    expect(popup.close).toHaveBeenCalled();
    expect(popup.location.replace).not.toHaveBeenCalled();
  });

  it("falls back to a normal new tab when the popup is blocked", async () => {
    openSpy.mockReturnValueOnce(null).mockReturnValueOnce(null);
    await openShipmentLabel(
      { id: "s1", carrier_key: "zrexpress", label_url: FRESH_URL },
      "store-1",
    );
    expect(openSpy).toHaveBeenLastCalledWith(FRESH_URL, "_blank", "noopener,noreferrer");
  });
});
