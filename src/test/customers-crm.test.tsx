import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import { toast } from "sonner";

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({
      pathname: "/customers",
      href: "/customers",
      search: {},
      hash: "",
      state: {},
    }),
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

const fakeTables: Record<string, any[]> = {};
const deleteCalls: { table: string; column: string; values: string[] }[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: (table: string) => {
      const rows = () => fakeTables[table] ?? [];
      let phoneIn: string[] | null = null;
      let nameEq: string | null = null;
      const chain: any = {
        select: () => chain,
        eq: (column: string, value: any) => {
          if (column === "customer_name") nameEq = String(value);
          return chain;
        },
        in: (column: string, values: any[]) => {
          if (column === "phone") phoneIn = values.map(String);
          return chain;
        },
        order: () => chain,
        range: (from: number, to: number) =>
          Promise.resolve({ data: rows().slice(from, to + 1), error: null }),
        limit: () => {
          let out = rows();
          if (phoneIn) out = out.filter((r) => phoneIn!.includes(String(r.phone ?? "")));
          if (nameEq) out = out.filter((r) => String(r.customer_name ?? "") === nameEq);
          return Promise.resolve({ data: out, error: null });
        },
        maybeSingle: () =>
          Promise.resolve({ data: table === "user_roles" ? { role: "owner" } : null, error: null }),
        insert: (row: any) => {
          (fakeTables[table] ??= []).push(row);
          return Promise.resolve({ data: row, error: null });
        },
        delete: () => {
          const builder: any = {
            eq: () => builder,
            in: (column: string, values: any[]) => {
              deleteCalls.push({ table, column, values: values.map(String) });
              if (column === "phone") {
                const set = new Set(values.map(String));
                fakeTables[table] = rows().filter((r) => !set.has(String(r.phone ?? "")));
              }
              return builder;
            },
            then: (resolve: any, reject: any) =>
              Promise.resolve({ error: null }).then(resolve, reject),
          };
          return builder;
        },
      };
      chain.then = (resolve: any, reject: any) =>
        Promise.resolve({ data: rows(), error: null }).then(resolve, reject);
      return chain;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
    auth: { getUser: () => Promise.resolve({ data: { user: { id: "u1" } } }) },
    functions: { invoke: vi.fn().mockResolvedValue({ data: {}, error: null }) },
  };
  return { supabase };
});

import { Route as CustomersRoute } from "@/routes/customers";

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "s1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    userRole: null,
    storePhone: "0551234567",
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  } as AuthContextValue;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Page = CustomersRoute.options.component!;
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

const orderAhmad = [
  {
    id: "o1",
    store_id: "s1",
    payload: {},
    phone: "0551234567",
    customer_name: "أحمد",
    wilaya: "16 - Alger",
    total: 5000,
    status: "delivered",
    created_at: "2026-01-02T10:00:00Z",
  },
  {
    id: "o2",
    store_id: "s1",
    payload: {},
    phone: "0551234567",
    customer_name: "",
    wilaya: "",
    total: 3000,
    status: "new",
    created_at: "2026-01-01T10:00:00Z",
  },
];

const orderSara = [
  {
    id: "o3",
    store_id: "s1",
    payload: {},
    phone: "0559998888",
    customer_name: "سارة",
    wilaya: "31 - Oran",
    total: 12000,
    status: "confirmed",
    created_at: "2026-02-01T10:00:00Z",
  },
];

describe("Customers CRM", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("coddz_lang", "en");
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    deleteCalls.length = 0;
    vi.clearAllMocks();
  });

  it("opens a full profile with lifetime stats and order history", async () => {
    fakeTables["orders"] = orderAhmad;
    fakeTables["blacklist"] = [];

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /0551234567/ }));

    expect(await screen.findByText("Lifetime value")).toBeInTheDocument();
    expect(screen.getByText("Average order")).toBeInTheDocument();
    expect(screen.getByText("First order")).toBeInTheDocument();
    expect(screen.getByText("Last order")).toBeInTheDocument();
    // 1 confirmed (delivered) of 2 orders
    expect(screen.getByText("50%")).toBeInTheDocument();
    // Order history loads for the canonical phone (scoped to the drawer because
    // the card behind it also shows a "New" segment badge)
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Delivered")).toBeInTheDocument();
    expect(within(dialog).getAllByText("New")).toHaveLength(1);
  });

  it("sorts the list by the chosen column", async () => {
    fakeTables["orders"] = [...orderAhmad, ...orderSara];
    fakeTables["blacklist"] = [];

    renderPage();
    const cards = () => screen.getAllByRole("button", { name: /05\d{8}/ });
    await waitFor(() => expect(cards()).toHaveLength(2));

    // default: top spend first (12 000 > 8 000)
    expect(cards()[0]).toHaveTextContent("0559998888");

    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "orders" } });
    // most orders first (2 > 1)
    expect(cards()[0]).toHaveTextContent("0551234567");

    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "recent" } });
    expect(cards()[0]).toHaveTextContent("0559998888");
  });

  it("shows the blacklist reason and removes the customer from it", async () => {
    fakeTables["orders"] = orderSara;
    fakeTables["blacklist"] = [
      {
        id: "b1",
        store_id: "s1",
        phone: "0559998888",
        reason: "refused delivery",
        created_at: "2026-02-02T10:00:00Z",
      },
    ];

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /0559998888/ }));

    expect(await screen.findByText(/refused delivery/)).toBeInTheDocument();
    expect(screen.getByText(/Added on/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove from blacklist" }));

    await waitFor(() =>
      expect(
        deleteCalls.some(
          (call) =>
            call.table === "blacklist" &&
            call.column === "phone" &&
            call.values.includes("+213559998888"),
        ),
      ).toBe(true),
    );
    expect(toast.success).toHaveBeenCalledWith("Removed from blacklist");
    // Refetch shows the customer is no longer blacklisted
    expect(await screen.findByRole("button", { name: "Add to blacklist" })).toBeInTheDocument();
  });

  it("keeps the blacklist add flow for a normal customer", async () => {
    fakeTables["orders"] = orderAhmad;
    fakeTables["blacklist"] = [];

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /0551234567/ }));

    fireEvent.click(await screen.findByRole("button", { name: "Add to blacklist" }));
    fireEvent.change(screen.getByPlaceholderText(/optional/i), {
      target: { value: "too many returns" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(fakeTables["blacklist"]).toHaveLength(1));
    expect(fakeTables["blacklist"][0]).toMatchObject({
      store_id: "s1",
      phone: "0551234567",
      reason: "too many returns",
    });
    expect(toast.success).toHaveBeenCalled();
  });
});
