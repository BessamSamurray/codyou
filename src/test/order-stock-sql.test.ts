import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const orderId = "00000000-0000-0000-0000-000000000011";
const productId = "00000000-0000-0000-0000-000000000012";
const storeId = "00000000-0000-0000-0000-000000000013";
const userId = "00000000-0000-0000-0000-000000000014";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    CREATE TABLE public.profiles (id uuid PRIMARY KEY);
    CREATE TABLE public.products (id uuid PRIMARY KEY, store_id uuid NOT NULL, stock integer NOT NULL, payload jsonb NOT NULL DEFAULT '{}');
    CREATE TABLE public.orders (id uuid PRIMARY KEY, store_id uuid NOT NULL, status text NOT NULL, return_restock boolean NOT NULL DEFAULT false);
    CREATE TABLE public.order_items (order_id uuid NOT NULL, store_id uuid NOT NULL, product_id uuid, quantity integer NOT NULL);
    CREATE TABLE public.stock_movements (store_id uuid NOT NULL, product_id uuid NOT NULL, change integer NOT NULL, reason text NOT NULL, order_id uuid, created_by uuid);
  `);
  await db.exec(
    readFileSync(
      "supabase/migrations/20261201213427_526ded98-b67f-4062-80ee-85571b2d6d1e.sql",
      "utf8",
    ),
  );
  await db.exec(`
    CREATE TRIGGER orders_stock_on_status_change
    AFTER UPDATE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.sync_order_stock_on_status_change();
  `);
}, 60_000);

beforeEach(async () => {
  await db.exec(`
    DELETE FROM public.stock_movements;
    DELETE FROM public.order_items;
    DELETE FROM public.orders;
    DELETE FROM public.products;
    DELETE FROM public.profiles;
  `);
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.query("INSERT INTO public.profiles VALUES ($1)", [userId]);
  await db.query(
    'INSERT INTO public.products VALUES ($1, $2, 10, \'{"stock":10,"name":"Retained"}\')',
    [productId, storeId],
  );
  await db.query("INSERT INTO public.orders VALUES ($1, $2, 'new', false)", [orderId, storeId]);
  await db.query("INSERT INTO public.order_items VALUES ($1, $2, $3, 1), ($1, $2, $3, 2)", [
    orderId,
    storeId,
    productId,
  ]);
});

afterAll(async () => {
  await db.close();
});

async function setStatus(status: string, returnRestock = false) {
  await db.query("UPDATE public.orders SET status = $1, return_restock = $2 WHERE id = $3", [
    status,
    returnRestock,
    orderId,
  ]);
}

async function state() {
  const product = await db.query<{ stock: number; payload: { stock: number; name: string } }>(
    "SELECT stock, payload FROM public.products WHERE id = $1",
    [productId],
  );
  const movements = await db.query<{ change: number; reason: string; created_by: string }>(
    "SELECT change, reason, created_by FROM public.stock_movements WHERE order_id = $1",
    [orderId],
  );
  return { product: product.rows[0], movements: movements.rows };
}

describe("deployed order-stock SQL", () => {
  it("combines repeated items and never deducts twice for the same shipment", async () => {
    await setStatus("shipped");
    await setStatus("confirmed");
    await setStatus("shipped");

    expect(await state()).toEqual({
      product: { stock: 7, payload: { stock: 7, name: "Retained" } },
      movements: [{ change: -3, reason: "order_shipped", created_by: userId }],
    });
  });

  it("restores exactly the deducted quantity after delivery and return", async () => {
    await setStatus("shipped");
    await setStatus("delivered");
    await setStatus("returned", true);

    expect(await state()).toEqual({
      product: { stock: 10, payload: { stock: 10, name: "Retained" } },
      movements: [
        { change: -3, reason: "order_shipped", created_by: userId },
        { change: 3, reason: "order_returned", created_by: userId },
      ],
    });
  });

  it("keeps stock deducted when the merchant refuses return restocking", async () => {
    await setStatus("shipped");
    await setStatus("returned", false);

    const saved = await state();
    expect(saved.product?.stock).toBe(7);
    expect(saved.movements).toEqual([{ change: -3, reason: "order_shipped", created_by: userId }]);
  });

  it("does not restock an order that was never shipped or delivered", async () => {
    await setStatus("returned", true);

    expect(await state()).toEqual({
      product: { stock: 10, payload: { stock: 10, name: "Retained" } },
      movements: [],
    });
  });

  it("returns only an existing two-unit deduction rather than the three units ordered", async () => {
    await setStatus("delivered");
    await db.query(
      "UPDATE public.products SET stock = 8, payload = jsonb_set(payload, '{stock}', '8') WHERE id = $1",
      [productId],
    );
    await db.query(
      "INSERT INTO public.stock_movements VALUES ($1, $2, -2, 'order_shipped', $3, $4)",
      [storeId, productId, orderId, userId],
    );
    await setStatus("returned", true);

    const saved = await state();
    expect(saved.product).toEqual({ stock: 10, payload: { stock: 10, name: "Retained" } });
    expect(saved.movements.map((movement) => movement.change)).toEqual([-2, 2]);
  });

  it("keeps direct anonymous execution disabled", async () => {
    const result = await db.query<{ allowed: boolean }>(
      "SELECT has_function_privilege('anon', 'public.sync_order_stock_on_status_change()', 'EXECUTE') AS allowed",
    );
    expect(result.rows[0]?.allowed).toBe(false);
  });
});
