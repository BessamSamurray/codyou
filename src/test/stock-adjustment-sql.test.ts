import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const productId = "00000000-0000-0000-0000-000000000001";
const storeId = "00000000-0000-0000-0000-000000000002";
const userId = "00000000-0000-0000-0000-000000000003";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE SCHEMA private;
    CREATE TABLE public.products (id uuid PRIMARY KEY, store_id uuid NOT NULL, stock integer NOT NULL, payload jsonb);
    CREATE TABLE public.stock_movements (store_id uuid, product_id uuid, change integer, reason text, created_by uuid);
    CREATE TABLE public.user_roles (user_id uuid, store_id uuid, role text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    CREATE FUNCTION private.has_store_role(_store_id uuid, _roles text[]) RETURNS boolean LANGUAGE sql AS $$
      SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND store_id = _store_id AND role = ANY(_roles));
    $$;
  `);
  await db.exec(
    readFileSync(
      "supabase/migrations/20261201210808_6f467d0f-4234-414e-8683-e9864b18c40f.sql",
      "utf8",
    ),
  );
}, 60_000);

beforeEach(async () => {
  await db.exec(
    "DELETE FROM public.stock_movements; DELETE FROM public.products; DELETE FROM public.user_roles;",
  );
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.query("INSERT INTO public.user_roles VALUES ($1, $2, 'owner')", [userId, storeId]);
  await db.query(
    'INSERT INTO public.products VALUES ($1, $2, 5, \'{"stock":5,"name":"Retained"}\')',
    [productId, storeId],
  );
});

afterAll(async () => {
  await db.close();
});

async function adjust(delta: number | null, reason = "count correction") {
  const result = await db.query<{ stock: number }>(
    "SELECT public.adjust_stock($1, $2, $3) AS stock",
    [productId, delta, reason],
  );
  return result.rows[0]?.stock;
}

async function state() {
  const result = await db.query<{ stock: number; payload: { stock: number; name: string } }>(
    "SELECT stock, payload FROM public.products WHERE id = $1",
    [productId],
  );
  const movements = await db.query("SELECT * FROM public.stock_movements");
  return { product: result.rows[0], movements: movements.rows };
}

describe("deployed stock-adjustment SQL", () => {
  it("rejects 5 - 6 without changing stock, payload, or history", async () => {
    await expect(adjust(-6)).rejects.toMatchObject({ code: "22003" });
    expect(await state()).toEqual({
      product: { stock: 5, payload: { stock: 5, name: "Retained" } },
      movements: [],
    });
  });

  it("permits exactly zero stock", async () => {
    expect(await adjust(-5)).toBe(0);
    expect((await state()).product?.payload.stock).toBe(0);
  });

  it("synchronizes quantity and payload and creates one history entry with its reason", async () => {
    expect(await adjust(3, "  delivery received  ")).toBe(8);
    const saved = await state();
    expect(saved.product).toEqual({ stock: 8, payload: { stock: 8, name: "Retained" } });
    expect(saved.movements).toEqual([
      {
        store_id: storeId,
        product_id: productId,
        change: 3,
        reason: "delivery received",
        created_by: userId,
      },
    ]);
  });

  it.each(["owner", "manager", "stock_keeper"])("preserves %s adjustment access", async (role) => {
    await db.query("UPDATE public.user_roles SET role = $1", [role]);
    expect(await adjust(1)).toBe(6);
  });

  it("rejects agents with no stock or history changes", async () => {
    await db.exec("UPDATE public.user_roles SET role = 'agent'");
    await expect(adjust(1)).rejects.toMatchObject({ code: "42501" });
    expect((await state()).product?.stock).toBe(5);
    expect((await state()).movements).toHaveLength(0);
  });

  it("rejects members of a different store", async () => {
    await db.exec("UPDATE public.user_roles SET store_id = '00000000-0000-0000-0000-000000000004'");
    await expect(adjust(1)).rejects.toMatchObject({ code: "42501" });
  });

  it("rejects signed-out callers", async () => {
    await db.exec("SELECT set_config('request.jwt.claim.sub', '', false)");
    await expect(adjust(1)).rejects.toMatchObject({ code: "42501" });
  });

  it("treats a null delta as zero and falls back to the manual reason", async () => {
    expect(await adjust(null, "  ")).toBe(5);
    expect((await state()).movements[0]).toMatchObject({ change: 0, reason: "manual" });
  });

  it("rolls back quantity changes when writing history fails", async () => {
    await db.exec("ALTER TABLE public.stock_movements ALTER COLUMN reason TYPE varchar(3)");
    try {
      await expect(adjust(2, "too long")).rejects.toMatchObject({ code: "22001" });
      expect((await state()).product?.stock).toBe(5);
      expect((await state()).product?.payload.stock).toBe(5);
      expect((await state()).movements).toHaveLength(0);
    } finally {
      await db.exec("ALTER TABLE public.stock_movements ALTER COLUMN reason TYPE text");
    }
  });

  it("keeps anonymous execution disabled", async () => {
    const result = await db.query<{ allowed: boolean }>(
      "SELECT has_function_privilege('anon', 'public.adjust_stock(uuid,integer,text)', 'EXECUTE') AS allowed",
    );
    expect(result.rows[0]?.allowed).toBe(false);
  });
});
