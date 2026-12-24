import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
      pathname: "/payouts",
      href: "/payouts",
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
const updateCalls: { table: string; patch: any; filters: [string, any][] }[] = [];
let payoutSelectError: { code: string; message: string } | null = null;

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: (table: string) => {
      const rows = () => fakeTables[table] ?? [];
      let inIds: string[] | null = null;
      const chain: any = {
        select: () => chain,
        eq: (_column: string, _value: any) => chain,
        in: (column: string, values: any[]) => {
          if (column === "id") inIds = values.map(String);
          return chain;
        },
        order: () => chain,
        update: (patch: any) => {
          const filters: [string, any][] = [];
          const builder: any = {
            eq: (column: string, value: any) => {
              filters.push([column, value]);
              return builder;
            },
            in: (column: string, values: any[]) => {
              if (column === "id") inIds = values.map(String);
              return builder;
            },
            then: (resolve: any, reject: any) => {
              updateCalls.push({ table, patch, filters });
              // Replace the array (like PostgREST returns fresh rows) — in-place
              // mutation keeps the same reference and react-query skips re-render.
              const set = inIds ? new Set(inIds) : null;
              fakeTables[table] = rows().map((row) => {
                const matches = set
                  ? set.has(String(row.id))
                  : filters.every(([c, v]) => String(row[c]) === String(v));
                return matches ? { ...row, ...patch } : row;
              });
              inIds = null;
              return Promise.resolve({ data: null, error: null }).then(resolve, reject);
            },
          };
          return builder;
        },
        insert: (row: any) => {
          const inserted = { id: `p${(fakeTables[table] ?? []).length + 1}`, ...row };
          // New array reference so react-query treats the refetch as changed.
          fakeTables[table] = [...(fakeTables[table] ?? []), inserted];
          const builder: any = {
            select: () => builder,
            single: () => Promise.resolve({ data: inserted, error: null }),
          };
          builder.then = (resolve: any, reject: any) =>
            Promise.resolve({ data: inserted, error: null }).then(resolve, reject);
          return builder;
        },
        delete: () => {
          const filters: [string, any][] = [];
          const builder: any = {
            eq: (column: string, value: any) => {
              filters.push([column, value]);
              return builder;
            },
            then: (resolve: any, reject: any) => {
              fakeTables[table] = rows().filter(
                (r) => !filters.every(([c, v]) => String(r[c]) === String(v)),
              );
              return Promise.resolve({ error: null }).then(resolve, reject);
            },
          };
          return builder;
        },
      };
      chain.then = (resolve: any, reject: any) => {
        if (table === "payouts" && payoutSelectError) {
          return Promise.resolve({ data: null, error: payoutSelectError }).then(resolve, reject);
        }
        return Promise.resolve({ data: rows(), error: null }).then(resolve, reject);
      };
      return chain;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
    auth: { getUser: () => Promise.resolve({ data: { user: { id: "u1" } } }) },
    functions: { invoke: vi.fn().mockResolvedValue({ data: {}, error: null }) },
  };
  return { supabase };
});

import { Route as PayoutsRoute } from "@/routes/payouts";

// The DOM renders U+202F (narrow no-break space) separators; Testing Library
// normalizes them to plain spaces in the haystack but not in the expected
// string, so assertions must use plain spaces.
const money = (n: number) => {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${abs} DA`;
};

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
  const Page = PayoutsRoute.options.component!;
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

const shipments = [
  {
    id: "sh1",
    store_id: "s1",
    carrier: "Yalidine",
    tracking_number: "YAL-1",
    cod_amount: 5000,
    collected: true,
    collected_at: "2026-03-01T10:00:00Z",
    payout_id: null,
    created_at: "2026-02-28T10:00:00Z",
  },
  {
    id: "sh2",
    store_id: "s1",
    carrier: "Yalidine",
    tracking_number: "YAL-2",
    cod_amount: 3000,
    collected: true,
    collected_at: "2026-03-02T10:00:00Z",
    payout_id: null,
    created_at: "2026-03-01T10:00:00Z",
  },
  {
    id: "sh3",
    store_id: "s1",
    carrier: "Yalidine",
    tracking_number: "YAL-3",
    cod_amount: 4000,
    collected: true,
    collected_at: "2026-02-20T10:00:00Z",
    payout_id: "p1",
    created_at: "2026-02-19T10:00:00Z",
  },
];

describe("Payouts page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("coddz_lang", "en");
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    updateCalls.length = 0;
    payoutSelectError = null;
    vi.clearAllMocks();
  });

  it("shows awaiting, received and fees from linked shipments", async () => {
    fakeTables["shipments"] = shipments.map((s) => ({ ...s }));
    fakeTables["payouts"] = [
      {
        id: "p1",
        store_id: "s1",
        carrier: "Yalidine",
        amount: 3500,
        paid_at: "2026-03-03",
        note: null,
      },
    ];

    renderPage();

    // wait for the shipments query to resolve (KPI values are 0 while loading)
    expect(await screen.findByText(money(8000))).toBeInTheDocument();
    expect(screen.getByText("Awaiting payout")).toBeInTheDocument();
    expect(screen.getByText("Received")).toBeInTheDocument();
    expect(screen.getByText("Carrier fees")).toBeInTheDocument();

    // awaiting = 5000 + 3000 (sh3 is already covered by p1)
    // received = 3500 — also shown in the history row, so match all
    expect(screen.getAllByText(money(3500)).length).toBeGreaterThan(0);
    // fees = (4000 covered) - 3500 received = 500 — also the history diff
    expect(screen.getAllByText(money(500)).length).toBeGreaterThan(0);

    // awaiting table lists only the two uncovered shipments
    expect(screen.getAllByText("YAL-1").length).toBeGreaterThan(0);
    expect(screen.getAllByText("YAL-2").length).toBeGreaterThan(0);
    expect(screen.queryByText("YAL-3")).not.toBeInTheDocument();
  });

  it("records a payout covering selected shipments and links them", async () => {
    fakeTables["shipments"] = shipments.map((s) => ({ ...s }));
    fakeTables["payouts"] = [];

    renderPage();
    // the record button is disabled until the shipments query resolves
    await screen.findAllByText("YAL-1");
    fireEvent.click(screen.getAllByRole("button", { name: "Record payout" })[0]!);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    // dialog preselects all awaiting shipments of the first carrier: 5000 + 3000
    expect(screen.getByText("Covers 2 shipments")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Amount received/), {
      target: { value: "7400" },
    });
    // difference vs expected 8000
    expect(screen.getByText(/Difference:/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fakeTables["payouts"]).toHaveLength(1));
    expect(fakeTables["payouts"][0]).toMatchObject({
      store_id: "s1",
      carrier: "Yalidine",
      amount: 7400,
      paid_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
    const link = updateCalls.find((c) => c.table === "shipments" && c.patch.payout_id);
    expect(link).toBeTruthy();
    expect(toast.success).toHaveBeenCalledWith("Payout recorded");

    // after refetch the awaiting total drops to zero (all linked)
    await waitFor(() => expect(screen.getByText(money(0))).toBeInTheDocument());
  });

  it("deletes a payout and unlinks its shipments", async () => {
    window.confirm = vi.fn(() => true) as unknown as typeof window.confirm;
    fakeTables["shipments"] = shipments.map((s) => ({ ...s }));
    fakeTables["payouts"] = [
      {
        id: "p1",
        store_id: "s1",
        carrier: "Yalidine",
        amount: 3500,
        paid_at: "2026-03-03",
        note: null,
      },
    ];

    renderPage();
    fireEvent.click((await screen.findAllByRole("button", { name: "Delete" }))[0]!);

    await waitFor(() => expect(fakeTables["payouts"]).toHaveLength(0));
    const unlink = updateCalls.find((c) => c.table === "shipments" && c.patch.payout_id === null);
    expect(unlink).toBeTruthy();
    expect(toast.success).toHaveBeenCalledWith("Payout deleted");
  });

  it("asks for at least one shipment before saving", async () => {
    fakeTables["shipments"] = shipments.map((s) => ({ ...s }));
    fakeTables["payouts"] = [];

    renderPage();
    // the record button is disabled until the shipments query resolves
    await screen.findAllByText("YAL-1");
    fireEvent.click(screen.getAllByRole("button", { name: "Record payout" })[0]!);
    await screen.findByRole("dialog");

    // uncheck every preselected shipment
    fireEvent.click(screen.getByRole("checkbox", { name: /YAL-1/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /YAL-2/ }));

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Select at least one shipment"));
    expect(fakeTables["payouts"]).toHaveLength(0);
  });

  it("shows the setup banner when the payouts table does not exist yet", async () => {
    payoutSelectError = {
      code: "42P01",
      message: 'relation "public.payouts" does not exist',
    };
    fakeTables["shipments"] = shipments.map((s) => ({ ...s }));

    renderPage();

    expect(await screen.findByText("The payouts table is not ready yet")).toBeInTheDocument();
    // recording is disabled until the table exists
    const recordBtn = screen.getByRole("button", { name: "Record payout" });
    expect(recordBtn).toBeDisabled();
    // and the awaiting/history tables are not rendered
    expect(screen.queryAllByText("YAL-1").length).toBe(0);
    expect(screen.getByText("Payout history")).toBeInTheDocument();
  });
});
