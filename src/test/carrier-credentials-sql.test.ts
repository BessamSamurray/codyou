import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const storeId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";

beforeAll(async () => {
  await db.exec(`
    CREATE SCHEMA auth; CREATE SCHEMA private;
    CREATE TABLE public.user_roles (store_id uuid, user_id uuid, role text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    CREATE FUNCTION private.has_store_role(s uuid, roles text[]) RETURNS boolean LANGUAGE sql AS $$
      SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE store_id = s AND user_id = auth.uid() AND role = ANY(roles));
    $$;
    CREATE TABLE public.carrier_connections (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), store_id uuid NOT NULL,
      carrier text NOT NULL, settings jsonb, status text, last_error text,
      updated_at timestamptz DEFAULT now(), UNIQUE(store_id, carrier),
      CONSTRAINT carrier_connections_carrier_check CHECK (carrier IN ('zrexpress'))
    );
    CREATE TABLE public.carrier_credentials (
      connection_id uuid PRIMARY KEY REFERENCES public.carrier_connections(id),
      credentials jsonb, updated_at timestamptz DEFAULT now()
    );
  `);
  await db.exec(
    readFileSync(
      "supabase/migrations/20261208014411_130c4012-6ff1-4180-a6e1-85e962d41aa3.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261208030157_acd43c60-d34f-4ced-9b0c-e95c5f265401.sql",
      "utf8",
    ),
  );
}, 30_000);

beforeEach(async () => {
  await db.exec(
    "DELETE FROM public.carrier_credentials; DELETE FROM public.carrier_connections; DELETE FROM public.user_roles;",
  );
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.query("INSERT INTO public.user_roles VALUES ($1, $2, 'owner')", [storeId, userId]);
});

afterAll(async () => {
  await db.close();
});

function save(carrier: string, credentials = { token: "sandbox-test-token" }) {
  return db.query<{ id: string }>(
    "SELECT public.set_carrier_credentials($1, $2, $3::jsonb) AS id",
    [storeId, carrier, JSON.stringify(credentials)],
  );
}

describe("deployed courier credential rules", () => {
  it("saves Airtable tokens and base/table/mapping settings through the unchanged four-argument RPC", async () => {
    const settings = {
      baseId: "appSandbox",
      tableId: "tblOrders",
      mapping: { phone: "Phone", customer_name: "Name" },
    };
    const credentials = { token: "sandbox-airtable-pat" };
    const result = await db.query<{ id: string }>(
      "SELECT public.set_carrier_credentials($1, $2, $3::jsonb, $4::jsonb) AS id",
      [storeId, "airtable", JSON.stringify(credentials), JSON.stringify(settings)],
    );
    expect(result.rows[0]?.id).toEqual(expect.any(String));
    expect(
      (
        await db.query(
          "SELECT c.carrier, c.settings, k.credentials FROM public.carrier_connections c JOIN public.carrier_credentials k ON k.connection_id = c.id",
        )
      ).rows,
    ).toEqual([{ carrier: "airtable", settings, credentials }]);
  });

  it.each(["owner", "manager"])("allows %s to save Airtable credentials", async (role) => {
    await db.query("UPDATE public.user_roles SET role = $1", [role]);
    expect((await save("airtable")).rows[0]?.id).toEqual(expect.any(String));
  });

  it.each(["agent", "stock_keeper"])("rejects Airtable saves by %s", async (role) => {
    await db.query("UPDATE public.user_roles SET role = $1", [role]);
    await expect(save("airtable")).rejects.toMatchObject({ code: "42501" });
    expect((await db.query("SELECT * FROM public.carrier_connections")).rows).toHaveLength(0);
  });

  it.each(["ecomdelivery", "osenexpress", "terminaldelivery", "zimou"])(
    "allows %s through the constraint and credential RPC",
    async (carrier) => {
      const result = await save(carrier);
      expect(result.rows[0]?.id).toEqual(expect.any(String));
      const saved = await db.query<{ carrier: string; credentials: { token: string } }>(
        "SELECT c.carrier, k.credentials FROM public.carrier_connections c JOIN public.carrier_credentials k ON k.connection_id = c.id",
      );
      expect(saved.rows).toEqual([{ carrier, credentials: { token: "sandbox-test-token" } }]);
    },
  );

  it("preserves ZR Express support", async () => {
    expect((await save("zrexpress")).rows[0]?.id).toEqual(expect.any(String));
  });

  it("allows managers to save Zimou credentials", async () => {
    await db.exec("UPDATE public.user_roles SET role = 'manager'");
    expect((await save("zimou")).rows[0]?.id).toEqual(expect.any(String));
  });

  it.each(["agent", "stock_keeper"])("rejects %s without saving credentials", async (role) => {
    await db.query("UPDATE public.user_roles SET role = $1", [role]);
    await expect(save("zimou")).rejects.toMatchObject({ code: "42501" });
    expect((await db.query("SELECT * FROM public.carrier_credentials")).rows).toHaveLength(0);
  });

  it("rejects signed-out credential saves", async () => {
    await db.exec("SELECT set_config('request.jwt.claim.sub', '', false)");
    await expect(save("zimou")).rejects.toMatchObject({ code: "42501" });
  });

  it("rejects unknown carriers", async () => {
    await expect(save("unknown-courier")).rejects.toThrow("bad carrier");
    await expect(
      db.query(
        "INSERT INTO public.carrier_connections (store_id, carrier) VALUES ($1, 'unknown-courier')",
        [storeId],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  });

  it("updates an existing connection without duplicating its credentials", async () => {
    const first = await save("zimou");
    const second = await save("zimou", { token: "replacement-sandbox-token" });
    expect(second.rows[0]?.id).toBe(first.rows[0]?.id);
    expect((await db.query("SELECT credentials FROM public.carrier_credentials")).rows).toEqual([
      { credentials: { token: "replacement-sandbox-token" } },
    ]);
  });
});
