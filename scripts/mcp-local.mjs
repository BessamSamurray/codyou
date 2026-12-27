#!/usr/bin/env node
// Local stdio MCP runner for COD YOU — for testing with Qoder/Claude Desktop
// before deploying the edge function. It signs in to Supabase as a COD YOU
// user (RLS applies) and speaks newline-delimited JSON-RPC 2.0 on stdio.
//
// Required env (or repo .env): SUPABASE_URL + SUPABASE_PUBLISHABLE_KEY
// Credentials: CODYOU_EMAIL + CODYOU_PASSWORD, or CODYOU_ACCESS_TOKEN
// Optional: CODYOU_STORE_ID (skip store auto-detection)

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";
import { createClient } from "@supabase/supabase-js";
import { parseErrorResponse } from "../supabase/functions/_shared/mcp/protocol.ts";
import { createMcpHandler } from "../supabase/functions/_shared/mcp/server.ts";

const HERE = dirname(fileURLToPath(import.meta.url));

function log(message) {
  process.stderr.write(`[codyou-mcp] ${message}\n`);
}

function die(message) {
  log(message);
  process.exit(1);
}

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  let content = "";
  try {
    content = readFileSync(file, "utf8");
  } catch {
    return;
  }
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile(resolve(HERE, "..", ".env"));
loadEnvFile(resolve(process.cwd(), ".env"));

const SUPABASE_URL =
  process.env["CODYOU_SUPABASE_URL"] ||
  process.env["SUPABASE_URL"] ||
  process.env["VITE_SUPABASE_URL"];
const ANON_KEY =
  process.env["CODYOU_SUPABASE_ANON_KEY"] ||
  process.env["SUPABASE_PUBLISHABLE_KEY"] ||
  process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
  process.env["SUPABASE_ANON_KEY"];
const ACCESS_TOKEN = process.env["CODYOU_ACCESS_TOKEN"];
const EMAIL = process.env["CODYOU_EMAIL"];
const PASSWORD = process.env["CODYOU_PASSWORD"];

if (!SUPABASE_URL || !ANON_KEY) {
  die(
    "Missing SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY (set them in the repo .env or environment).",
  );
}
if (!ACCESS_TOKEN && (!EMAIL || !PASSWORD)) {
  die(
    "Set CODYOU_EMAIL and CODYOU_PASSWORD (your COD YOU login) or CODYOU_ACCESS_TOKEN, then run: CODYOU_EMAIL=... CODYOU_PASSWORD=... node scripts/mcp-local.mjs",
  );
}

const AUTH_OPTIONS = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

let userId = "";
let supabase;

if (ACCESS_TOKEN) {
  supabase = createClient(SUPABASE_URL, ANON_KEY, {
    ...AUTH_OPTIONS,
    global: { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } },
  });
  const { data, error } = await supabase.auth.getUser(ACCESS_TOKEN);
  if (error || !data?.user)
    die(`Invalid CODYOU_ACCESS_TOKEN: ${error?.message ?? "unknown error"}`);
  userId = data.user.id;
} else {
  supabase = createClient(SUPABASE_URL, ANON_KEY, AUTH_OPTIONS);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: EMAIL,
    password: PASSWORD,
  });
  if (error || !data?.user) die(`Sign-in failed: ${error?.message ?? "unknown error"}`);
  userId = data.user.id;
}

const STORE_COLUMNS = "id, owner_id, name, wilaya, phone, onboarding_completed, onboarding_step";
const TEAM_ROLES = new Set(["owner", "manager", "agent", "stock_keeper"]);

// Mirrors pickActiveStore() in src/lib/store-access.ts.
async function resolveStoreId() {
  const forced = (process.env["CODYOU_STORE_ID"] ?? "").trim();
  if (forced) return forced;

  const { data: ownedRow, error: ownedErr } = await supabase
    .from("stores")
    .select(STORE_COLUMNS)
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle();
  if (ownedErr) die(`Could not load store: ${ownedErr.message}`);
  const ownedStore = ownedRow ?? null;

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("store_id, role")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  const memberships = (roleRows ?? []).filter((row) => row && typeof row.store_id === "string");
  const memberStoreIds = [...new Set(memberships.map((row) => row.store_id))].filter(
    (id) => id !== ownedStore?.id,
  );

  let memberStores = [];
  if (memberStoreIds.length) {
    const { data } = await supabase.from("stores").select(STORE_COLUMNS).in("id", memberStoreIds);
    memberStores = data ?? [];
  }
  const byId = new Map(memberStores.map((store) => [store.id, store]));
  let membership = null;
  for (const row of memberships) {
    if (ownedStore && row.store_id === ownedStore.id) continue;
    const store = byId.get(row.store_id);
    if (!store || !TEAM_ROLES.has(row.role)) continue;
    membership = { store, role: row.role };
    break;
  }
  if (ownedStore) {
    if (membership && !ownedStore.onboarding_completed) return membership.store.id;
    return ownedStore.id;
  }
  if (membership) return membership.store.id;
  return null;
}

const storeId = await resolveStoreId();
if (!storeId) {
  die("No store found for this user. Complete onboarding in COD YOU or set CODYOU_STORE_ID.");
}

const handler = createMcpHandler({ client: supabase, ctx: { storeId, userId } });
log(`ready — store ${storeId}`);

function send(message) {
  return new Promise((resolveWrite) => {
    process.stdout.write(`${JSON.stringify(message)}\n`, () => resolveWrite());
  });
}

async function handleLine(line) {
  let payload;
  try {
    payload = JSON.parse(line);
  } catch {
    await send(parseErrorResponse());
    return;
  }
  try {
    const response = await handleMcpRequest(handler, payload);
    if (response.body !== null) await send(response.body);
  } catch (error) {
    log(`request failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
let chain = Promise.resolve();
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  chain = chain.then(() => handleLine(trimmed));
});
rl.on("close", () => {
  chain.finally(() => process.exit(0));
});
