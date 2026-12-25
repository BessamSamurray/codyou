import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import type { Role } from "@/lib/rbac";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

const notes: { rows: Record<string, unknown>[] } = { rows: [] };
const inserted: Record<string, unknown>[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: () => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => Promise.resolve({ data: [...notes.rows], error: null }),
        insert: (row: Record<string, unknown>) => {
          inserted.push(row);
          notes.rows.unshift({
            id: `note-${inserted.length}`,
            created_at: "2026-03-01T10:00:00Z",
            updated_at: "2026-03-01T10:00:00Z",
            ...row,
          });
          return Promise.resolve({ error: null });
        },
        update: (patch: Record<string, unknown>) => ({
          eq: (_column: string, id: string) => ({
            eq: () => {
              const row = notes.rows.find((item) => item["id"] === id);
              if (row) Object.assign(row, patch);
              return Promise.resolve({ error: null });
            },
          }),
        }),
        delete: () => ({
          eq: (_column: string, id: string) => ({
            eq: () => {
              const index = notes.rows.findIndex((item) => item["id"] === id);
              if (index >= 0) notes.rows.splice(index, 1);
              return Promise.resolve({ error: null });
            },
          }),
        }),
      };
      return chain;
    },
  };
  return { supabase };
});

import { CustomerNotes } from "@/components/customers/customer-notes";

function makeAuth(role: Role | null, userId = "u1"): AuthContextValue {
  return {
    user: { id: userId, email: "staff@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "s1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    userRole: role,
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function renderNotes(role: Role | null, userId = "u1", phone = "0551234567") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth(role, userId)}>
          <CustomerNotes phone={phone} />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("CustomerNotes", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("coddz_lang", "en");
    notes.rows = [];
    inserted.length = 0;
    vi.clearAllMocks();
  });

  it("lists notes and marks who wrote them", async () => {
    notes.rows = [
      {
        id: "n1",
        store_id: "s1",
        customer_phone: "0551234567",
        author_id: "u1",
        body: "Prefers evening delivery",
        created_at: "2026-03-01T10:00:00Z",
        updated_at: "2026-03-01T10:00:00Z",
      },
      {
        id: "n2",
        store_id: "s1",
        customer_phone: "0551234567",
        author_id: "u2",
        body: "Called once, no answer",
        created_at: "2026-02-28T10:00:00Z",
        updated_at: "2026-02-28T10:00:00Z",
      },
    ];

    renderNotes("owner");

    expect(await screen.findByText("Prefers evening delivery")).toBeInTheDocument();
    expect(screen.getByText("Called once, no answer")).toBeInTheDocument();
    expect(screen.getByText(/^You/)).toBeInTheDocument();
    expect(screen.getByText(/^Team member/)).toBeInTheDocument();
  });

  it("adds a note for a customer phone and clears the draft", async () => {
    renderNotes("agent");

    const input = await screen.findByPlaceholderText("Write a note about this customer...");
    fireEvent.change(input, { target: { value: "  Asked for a call back  " } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));

    await waitFor(() => expect(inserted).toHaveLength(1));
    expect(inserted[0]).toMatchObject({
      store_id: "s1",
      customer_phone: "0551234567",
      author_id: "u1",
      body: "Asked for a call back",
    });
    expect(await screen.findByText("Asked for a call back")).toBeInTheDocument();
    expect(input).toHaveValue("");
  });

  it("lets an agent edit and delete only their own notes", async () => {
    notes.rows = [
      {
        id: "mine",
        store_id: "s1",
        customer_phone: "0551234567",
        author_id: "u1",
        body: "My note",
        created_at: "2026-03-01T10:00:00Z",
        updated_at: "2026-03-01T10:00:00Z",
      },
      {
        id: "other",
        store_id: "s1",
        customer_phone: "0551234567",
        author_id: "u2",
        body: "Manager note",
        created_at: "2026-02-28T10:00:00Z",
        updated_at: "2026-02-28T10:00:00Z",
      },
    ];

    renderNotes("agent");

    const mine = (await screen.findByText("My note")).closest("li")!;
    const other = screen.getByText("Manager note").closest("li")!;
    expect(within(mine).getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(within(other).queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();

    fireEvent.click(within(mine).getByRole("button", { name: "Edit" }));
    fireEvent.change(within(mine).getByRole("textbox"), { target: { value: "Updated note" } });
    fireEvent.click(within(mine).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(notes.rows.find((row) => row["id"] === "mine")?.["body"]).toBe("Updated note"),
    );
    expect(await screen.findByText("Updated note")).toBeInTheDocument();

    const edited = screen.getByText("Updated note").closest("li")!;
    fireEvent.click(within(edited).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByText("Updated note")).not.toBeInTheDocument());
  });

  it("lets owners and managers manage notes written by others", async () => {
    notes.rows = [
      {
        id: "other",
        store_id: "s1",
        customer_phone: "0551234567",
        author_id: "u2",
        body: "Agent note",
        created_at: "2026-02-28T10:00:00Z",
        updated_at: "2026-02-28T10:00:00Z",
      },
    ];

    renderNotes("manager", "u3");

    const row = (await screen.findByText("Agent note")).closest("li")!;
    expect(within(row).getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("hides the composer for roles that cannot add notes and explains missing phones", async () => {
    const { unmount } = renderNotes("stock_keeper");
    expect(await screen.findByText("No notes yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add note" })).not.toBeInTheDocument();
    unmount();

    renderNotes("owner", "u1", "");
    expect(
      await screen.findByText("Notes are available for customers with a phone number."),
    ).toBeInTheDocument();
  });
});
