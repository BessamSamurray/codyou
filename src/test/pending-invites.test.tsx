import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import { asActiveStore, type ActiveStore } from "@/lib/store-access";

const rpcCalls: { fn: string; args?: unknown }[] = [];
const navigateSpy = vi.fn();

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return { ...actual, useNavigate: () => navigateSpy };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (fn: string, args?: unknown) => {
      rpcCalls.push({ fn, args });
      if (fn === "my_pending_invites") {
        return Promise.resolve({
          data: [
            {
              id: "i1",
              store_id: "s1",
              store_name: "Atlas Store",
              role: "agent",
              email: "invitee@example.com",
              created_at: "2026-01-01T10:00:00Z",
            },
          ],
          error: null,
        });
      }
      if (fn === "accept_team_invite") return Promise.resolve({ data: "s1", error: null });
      return Promise.resolve({ data: null, error: null });
    },
  },
}));

import { PendingInvites } from "@/components/pending-invites";

function renderCard(refreshStore: AuthContextValue["refreshStore"]) {
  const auth: AuthContextValue = {
    user: { id: "u2", email: "invitee@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: null,
    storeName: null,
    storeWilaya: null,
    userRole: null,
    onboardingCompleted: false,
    onboardingStep: 0,
    signOut: async () => {},
    refreshStore,
  };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <LanguageProvider>
        <AuthContext.Provider value={auth}>
          <PendingInvites />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("PendingInvites", () => {
  beforeEach(() => {
    window.localStorage.setItem("coddz_lang", "en");
    rpcCalls.length = 0;
    navigateSpy.mockReset();
  });

  it("accepts an invitation, refreshes the active store and opens the dashboard", async () => {
    const joined: ActiveStore = {
      storeId: "s1",
      storeName: "Atlas Store",
      storeWilaya: null,
      storePhone: null,
      userRole: "agent",
      isOwner: false,
      onboardingCompleted: true,
      onboardingStep: 0,
    };
    const refreshStore = vi.fn(async () => joined);
    renderCard(refreshStore);

    expect(await screen.findByText(/Atlas Store/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));

    await waitFor(() =>
      expect(rpcCalls).toContainEqual({
        fn: "accept_team_invite",
        args: { p_invite_id: "i1" },
      }),
    );
    await waitFor(() => expect(refreshStore).toHaveBeenCalled());
    await waitFor(() =>
      expect(navigateSpy).toHaveBeenCalledWith({ to: "/dashboard", replace: true }),
    );
    expect(asActiveStore(joined)?.storeId).toBe("s1");
  });

  it("declines an invitation through the RPC", async () => {
    renderCard(vi.fn(async () => {}));

    fireEvent.click(await screen.findByRole("button", { name: "Decline" }));
    await waitFor(() =>
      expect(rpcCalls).toContainEqual({
        fn: "decline_team_invite",
        args: { p_invite_id: "i1" },
      }),
    );
  });

  it("renders nothing when there are no pending invitations", async () => {
    const { container } = renderCard(vi.fn(async () => {}));
    await waitFor(() => expect(rpcCalls.some((c) => c.fn === "my_pending_invites")).toBe(true));
    expect(container).toBeEmptyDOMElement();
  });
});
