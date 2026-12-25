import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const store = "11111111-1111-4111-8111-111111111111";
const otherStore = "33333333-3333-4333-8333-333333333333";
const user = "22222222-2222-4222-8222-222222222222";
const payout = "44444444-4444-4444-8444-444444444444";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA private;
    CREATE TABLE public.stores (id uuid PRIMARY KEY);
    CREATE TABLE public.profiles (id uuid PRIMARY KEY);
    CREATE TABLE public.user_roles (store_id uuid, user_id uuid, role text);
    CREATE TABLE public.shipments (id uuid PRIMARY KEY, store_id uuid);
    CREATE FUNCTION private.has_store_role(s uuid, roles text[]) RETURNS boolean
      LANGUAGE sql SECURITY DEFINER AS $$
      SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE store_id = s
        AND user_id = current_setting('request.jwt.claim.sub')::uuid AND role = ANY(roles));
    $$;
    CREATE FUNCTION private.is_store_member(s uuid) RETURNS boolean
      LANGUAGE sql SECURITY DEFINER AS $$
      SELECT private.has_store_role(s, ARRAY['owner','manager','agent','stock_keeper']);
    $$;
    GRANT USAGE ON SCHEMA private TO authenticated;
  `);
  await db.exec(
    readFileSync(
      "supabase/migrations/20261214002727_2a81e245-4b6e-4dad-a9f0-f26b90483668.sql",
      "utf8",
    ),
  );
}, 60_000);

beforeEach(async () => {
  await db.exec(
    "RESET ROLE; TRUNCATE public.shipments, public.payouts, public.user_roles, public.profiles, public.stores CASCADE;",
  );
  await db.query("INSERT INTO public.stores VALUES ($1), ($2)", [store, otherStore]);
  await db.query("INSERT INTO public.profiles VALUES ($1)", [user]);
  await db.query("INSERT INTO public.payouts (id, store_id, amount) VALUES ($1, $2, 5000)", [
    payout,
    store,
  ]);
  await db.query("INSERT INTO public.payouts (store_id, amount) VALUES ($1, 9000)", [otherStore]);
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [user]);
});

afterAll(async () => {
  await db.close();
});

async function asRole(role: string) {
  await db.query("INSERT INTO public.user_roles VALUES ($1, $2, $3)", [store, user, role]);
  await db.exec("SET ROLE authenticated;");
}

describe("payout reconciliation database rules", () => {
  it.each(["owner", "manager", "agent", "stock_keeper"])(
    "lets %s read only their store's payouts",
    async (role) => {
      await asRole(role);
      expect((await db.query("SELECT amount FROM public.payouts")).rows).toEqual([
        { amount: "5000.00" },
      ]);
    },
  );

  it.each(["owner", "manager"])("lets %s create, edit and delete payouts", async (role) => {
    await asRole(role);
    await db.query(
      "INSERT INTO public.payouts (store_id, amount, created_by) VALUES ($1, 7500, $2)",
      [store, user],
    );
    expect(
      (
        await db.query("UPDATE public.payouts SET amount = 6000 WHERE id = $1 RETURNING amount", [
          payout,
        ])
      ).rows,
    ).toEqual([{ amount: "6000.00" }]);
    expect(
      (await db.query("DELETE FROM public.payouts WHERE id = $1 RETURNING id", [payout])).rows,
    ).toEqual([{ id: payout }]);
  });

  it.each(["agent", "stock_keeper"])(
    "prevents %s from creating, editing or deleting payouts",
    async (role) => {
      await asRole(role);
      await expect(
        db.query("INSERT INTO public.payouts (store_id) VALUES ($1)", [store]),
      ).rejects.toMatchObject({ code: "42501" });
      expect((await db.query("UPDATE public.payouts SET amount = 1 RETURNING id")).rows).toEqual(
        [],
      );
      expect((await db.query("DELETE FROM public.payouts RETURNING id")).rows).toEqual([]);
    },
  );

  it("prevents a manager from creating or moving payouts into another store", async () => {
    await asRole("manager");
    await expect(
      db.query("INSERT INTO public.payouts (store_id) VALUES ($1)", [otherStore]),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query("UPDATE public.payouts SET store_id = $1 WHERE id = $2", [otherStore, payout]),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("hides payouts from non-members", async () => {
    await db.exec("SET ROLE authenticated;");
    expect((await db.query("SELECT * FROM public.payouts")).rows).toEqual([]);
  });

  it("clears shipment links when a payout is removed", async () => {
    await db.query("INSERT INTO public.shipments (id, store_id, payout_id) VALUES ($1, $2, $3)", [
      user,
      store,
      payout,
    ]);
    await db.query("DELETE FROM public.payouts WHERE id = $1", [payout]);
    expect((await db.query("SELECT payout_id FROM public.shipments")).rows).toEqual([
      { payout_id: null },
    ]);
  });
});
