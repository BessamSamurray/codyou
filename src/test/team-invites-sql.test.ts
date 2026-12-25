import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();

const owner = "00000000-0000-0000-0000-000000000001";
const invitee = "00000000-0000-0000-0000-000000000002";
const stranger = "00000000-0000-0000-0000-000000000003";
const storeId = "00000000-0000-0000-0000-000000000010";
const otherStoreId = "00000000-0000-0000-0000-000000000011";
const pendingInviteId = "00000000-0000-0000-0000-000000000020";
const acceptedInviteId = "00000000-0000-0000-0000-000000000021";
const foreignInviteId = "00000000-0000-0000-0000-000000000022";
const ownerInviteId = "00000000-0000-0000-0000-000000000023";

async function actAs(userId: string | null, email: string | null) {
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [
    JSON.stringify(email ? { email } : {}),
  ]);
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE SCHEMA private;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
    CREATE TABLE public.profiles (id uuid PRIMARY KEY, display_name text NOT NULL DEFAULT '');
    CREATE TABLE public.stores (
      id uuid PRIMARY KEY,
      owner_id uuid NOT NULL,
      name text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE public.user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      store_id uuid NOT NULL,
      role text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, store_id)
    );
    CREATE TABLE public.team_invites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      store_id uuid NOT NULL,
      email text NOT NULL,
      role text NOT NULL DEFAULT 'agent' CHECK (role IN ('owner', 'manager', 'agent', 'stock_keeper')),
      status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN NEW.updated_at = now(); RETURN NEW; END
    $$;
    CREATE TRIGGER team_invites_updated BEFORE UPDATE ON public.team_invites
      FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$
      SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
    $$;
    CREATE FUNCTION private.is_store_member(_store_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = _store_id AND s.owner_id = auth.uid())
          OR EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.store_id = _store_id AND ur.user_id = auth.uid()
          );
    $$;
  `);
  await db.exec(
    readFileSync("supabase/migrations/20261225000000_team_invites_acceptance.sql", "utf8"),
  );
}, 60_000);

beforeEach(async () => {
  await db.exec(`
    DELETE FROM public.team_invites;
    DELETE FROM public.user_roles;
    DELETE FROM public.profiles;
    DELETE FROM public.stores;
    DELETE FROM auth.users;
  `);
  await db.query("INSERT INTO auth.users VALUES ($1, $2), ($3, $4), ($5, $6)", [
    owner,
    "owner@example.com",
    invitee,
    "InVitee@Example.com",
    stranger,
    "stranger@example.com",
  ]);
  await db.query("INSERT INTO public.profiles VALUES ($1, $2), ($3, $4)", [
    owner,
    "Store Owner",
    invitee,
    "",
  ]);
  await db.query(
    "INSERT INTO public.stores (id, owner_id, name) VALUES ($1, $2, $3), ($4, $5, $6)",
    [storeId, owner, "Coddz Store", otherStoreId, stranger, "Other Store"],
  );
  await db.query(
    "INSERT INTO public.user_roles (user_id, store_id, role) VALUES ($1, $2, 'owner')",
    [owner, storeId],
  );
  await db.query(
    `INSERT INTO public.team_invites (id, store_id, email, role, status) VALUES
      ($1, $2, 'invitee@example.com', 'agent', 'pending'),
      ($3, $2, 'invitee@example.com', 'manager', 'accepted'),
      ($4, $5, 'stranger@example.com', 'stock_keeper', 'pending'),
      ($6, $2, 'invitee@example.com', 'owner', 'pending')`,
    [pendingInviteId, storeId, acceptedInviteId, foreignInviteId, otherStoreId, ownerInviteId],
  );
  await actAs(invitee, "invitee@example.com");
});

afterAll(async () => {
  await db.close();
});

describe("team invite acceptance SQL", () => {
  it("lists only pending invites addressed to the caller e-mail", async () => {
    const { rows } = await db.query<{
      id: string;
      store_name: string;
      role: string;
    }>("SELECT id, store_name, role FROM public.my_pending_invites()");
    expect(rows.map((row) => row.id).sort()).toEqual([pendingInviteId, ownerInviteId].sort());
    expect(rows.find((row) => row.id === pendingInviteId)).toMatchObject({
      store_name: "Coddz Store",
      role: "agent",
    });

    // The JWT e-mail casing must not matter.
    await actAs(invitee, "InVitee@Example.COM");
    const mixedCase = await db.query("SELECT id FROM public.my_pending_invites()");
    expect(mixedCase.rows.map((row: any) => row.id).sort()).toEqual(
      [pendingInviteId, ownerInviteId].sort(),
    );

    await actAs(stranger, "stranger@example.com");
    const other = await db.query<{ id: string }>("SELECT id FROM public.my_pending_invites()");
    expect(other.rows.map((row) => row.id)).toEqual([foreignInviteId]);
  });

  it("accepts a pending invite: grants the role and marks it accepted", async () => {
    const { rows } = await db.query<{ store_id: string }>(
      "SELECT public.accept_team_invite($1) AS store_id",
      [pendingInviteId],
    );
    expect(rows[0]?.store_id).toBe(storeId);

    const role = await db.query<{ role: string }>(
      "SELECT role FROM public.user_roles WHERE user_id = $1 AND store_id = $2",
      [invitee, storeId],
    );
    expect(role.rows).toEqual([{ role: "agent" }]);

    const invite = await db.query<{ status: string }>(
      "SELECT status FROM public.team_invites WHERE id = $1",
      [pendingInviteId],
    );
    expect(invite.rows[0]?.status).toBe("accepted");

    await expect(
      db.query("SELECT public.accept_team_invite($1)", [pendingInviteId]),
    ).rejects.toThrow(/Invite not found/);
  });

  it("refuses invites for other e-mails, owner roles, and accepted invites", async () => {
    await expect(
      db.query("SELECT public.accept_team_invite($1)", [foreignInviteId]),
    ).rejects.toThrow(/Invite not found/);
    await expect(db.query("SELECT public.accept_team_invite($1)", [ownerInviteId])).rejects.toThrow(
      /Invite not found/,
    );
    await expect(
      db.query("SELECT public.accept_team_invite($1)", [acceptedInviteId]),
    ).rejects.toThrow(/Invite not found/);

    const roles = await db.query("SELECT 1 FROM public.user_roles WHERE user_id = $1", [invitee]);
    expect(roles.rows).toHaveLength(0);
    const pending = await db.query<{ status: string }>(
      "SELECT status FROM public.team_invites WHERE id = $1",
      [foreignInviteId],
    );
    expect(pending.rows[0]?.status).toBe("pending");
  });

  it("requires an authenticated caller", async () => {
    await actAs(null, null);
    await expect(
      db.query("SELECT public.accept_team_invite($1)", [pendingInviteId]),
    ).rejects.toThrow(/Not authenticated/);
    await expect(
      db.query("SELECT public.decline_team_invite($1)", [pendingInviteId]),
    ).rejects.toThrow(/Not authenticated/);
  });

  it("keeps an existing membership role when the invite targets the same store", async () => {
    await db.query(
      "INSERT INTO public.user_roles (user_id, store_id, role) VALUES ($1, $2, 'stock_keeper')",
      [invitee, storeId],
    );
    await db.query("SELECT public.accept_team_invite($1)", [pendingInviteId]);
    const role = await db.query<{ role: string }>(
      "SELECT role FROM public.user_roles WHERE user_id = $1 AND store_id = $2",
      [invitee, storeId],
    );
    expect(role.rows).toEqual([{ role: "stock_keeper" }]);
  });

  it("declines only the caller's own pending invite", async () => {
    await expect(
      db.query("SELECT public.decline_team_invite($1)", [foreignInviteId]),
    ).rejects.toThrow(/Invite not found/);
    const kept = await db.query("SELECT 1 FROM public.team_invites WHERE id = $1", [
      foreignInviteId,
    ]);
    expect(kept.rows).toHaveLength(1);

    await db.query("SELECT public.decline_team_invite($1)", [pendingInviteId]);
    const gone = await db.query("SELECT 1 FROM public.team_invites WHERE id = $1", [
      pendingInviteId,
    ]);
    expect(gone.rows).toHaveLength(0);
  });

  it("lists store members with the owner first and hides the directory from non-members", async () => {
    await db.query("SELECT public.accept_team_invite($1)", [pendingInviteId]);

    const { rows: memberView } = await db.query<{
      user_id: string;
      role: string;
      display_name: string;
      email: string;
    }>("SELECT user_id, role, display_name, email FROM public.store_members($1)", [storeId]);
    expect(memberView).toEqual([
      { user_id: owner, role: "owner", display_name: "Store Owner", email: "owner@example.com" },
      { user_id: invitee, role: "agent", display_name: "invitee", email: "InVitee@Example.com" },
    ]);

    await actAs(owner, "owner@example.com");
    const ownerView = await db.query("SELECT user_id FROM public.store_members($1)", [storeId]);
    expect(ownerView.rows).toHaveLength(2);

    await actAs(stranger, "stranger@example.com");
    const strangerView = await db.query("SELECT user_id FROM public.store_members($1)", [storeId]);
    expect(strangerView.rows).toHaveLength(0);
  });

  it("lists the owner even when the owner role row is missing", async () => {
    await db.query("DELETE FROM public.user_roles WHERE user_id = $1", [owner]);
    await db.query(
      "INSERT INTO public.user_roles (user_id, store_id, role) VALUES ($1, $2, 'manager')",
      [invitee, storeId],
    );
    await actAs(invitee, "invitee@example.com");
    const { rows } = await db.query<{ user_id: string; role: string }>(
      "SELECT user_id, role FROM public.store_members($1)",
      [storeId],
    );
    expect(rows).toEqual([
      { user_id: owner, role: "owner" },
      { user_id: invitee, role: "manager" },
    ]);
  });
});
