import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NAV } from "@/components/dashboard-shell";

const ROUTES_DIR = join(process.cwd(), "src", "routes");

const EXCLUDED_ROUTES = new Set([
  "/",
  "/auth",
  "/auth/callback",
  "/health",
  "/onboarding",
  "/signup",
  "/reset-password",
  "/checkout",
  "/privacy",
  "/terms",
  "/__root",
  // Opened from the header bell, not the nav rail.
  "/notifications",
  // OAuth consent page reached from the MCP edge function, not the nav rail.
  "/oauth/authorize",
]);

function routePathFromSource(source: string): string | null {
  const match = source.match(/createFileRoute\(\s*["']([^"']+)["']\s*\)/);
  return match?.[1] ?? null;
}

describe("dashboard navigation coverage", () => {
  it("links every app route in the navigation list", () => {
    const linkedPaths = new Set(NAV.map((item) => item.to));
    const missing: string[] = [];

    for (const file of readdirSync(ROUTES_DIR)) {
      if (!file.endsWith(".tsx")) continue;

      const source = readFileSync(join(ROUTES_DIR, file), "utf8");
      const routePath = routePathFromSource(source);
      if (!routePath || EXCLUDED_ROUTES.has(routePath) || routePath.startsWith("/dev/")) continue;

      if (!linkedPaths.has(routePath)) missing.push(`${file} (${routePath})`);
    }

    expect(missing).toEqual([]);
  });
});
