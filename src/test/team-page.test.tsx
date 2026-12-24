import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

const inviteInserts: any[] = [];
const tables: Record<string, any[]> = {};

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: "/", href: "/", search: {}, hash: "", state: {} }),
    Link: ({ children, to, activeProps: _activeProps, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: (table: string) => {
      const rows: any[] = tables[table] ?? [];
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        gte: () => chain,
        lte: () => chain,
        order: () => chain,
        range: () => Promise.resolve({ data: rows, error: null }),
        limit: () => Promise.resolve({ data: rows, error: null }),
        maybeSingle: () =>
          Promise.resolve({
            data: table === "user_roles" ? { role: "owner" } : null,
            error: null,
          }),
        single: () => Promise.resolve({ data: null, error: null }),
        insert: (row: any) => {
          if (table === "team_invites") inviteInserts.push(row);
          const response = Promise.resolve({ data: { id: "created-1" }, error: null });
          return {
            select: () => ({ single: () => response }),
            then: (resolve: any, reject: any) => response.then(resolve, reject),
          };
        },
        delete: () => {
          const builder: any = {
            eq: () => builder,
            then: (resolve: any, reject: any) =>
              Promise.resolve({ error: null }).then(resolve, reject),
          };
          return builder;
        },
        then: (resolve: any, reject: any) =>
          Promise.resolve({ data: rows, error: null }).then(resolve, reject),
      };
      return chain;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
    auth: { getUser: () => Promise.resolve({ data: { user: null } }) },
  };
  return { supabase };
});

import { Route as TeamRoute } from "@/routes/team";

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "s1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    userRole: "owner",
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function renderPage(Page: React.ComponentType) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <Page />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("Team page", () => {
  beforeEach(() => {
    window.localStorage.setItem("coddz_lang", "en");
    inviteInserts.length = 0;
    tables["team_invites"] = [
      {
        id: "i1",
        store_id: "s1",
        email: "agent@example.com",
        role: "agent",
        status: "pending",
        created_at: "2026-01-01T10:00:00Z",
        updated_at: "2026-01-01T10:00:00Z",
      },
      {
        id: "i2",
        store_id: "s1",
        email: "stock@example.com",
        role: "stock_keeper",
        status: "accepted",
        created_at: "2026-01-02T10:00:00Z",
        updated_at: "2026-01-02T10:00:00Z",
      },
    ];
    tables["orders"] = [];
    tables["products"] = [];
    tables["user_roles"] = [{ role: "owner", store_id: "s1", user_id: "u1" }];
  });

  it("filters members by role and saves a pending invite", async () => {
    const Page = TeamRoute.options.component!;
    renderPage(Page);

    expect(await screen.findByText("agent")).toBeInTheDocument();
    expect(screen.getByText("stock")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Shipping prep" }));
    expect(screen.queryByText("agent")).not.toBeInTheDocument();
    expect(screen.getByText("stock")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(await screen.findByText("agent")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Invite member/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Email"), {
      target: { value: " New.Manager@Example.COM " },
    });
    fireEvent.change(within(dialog).getByLabelText("Role"), {
      target: { value: "manager" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /Save invite/ }));

    await waitFor(() => expect(inviteInserts).toHaveLength(1));
    expect(inviteInserts[0]).toMatchObject({
      store_id: "s1",
      email: "new.manager@example.com",
      role: "manager",
      status: "pending",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
