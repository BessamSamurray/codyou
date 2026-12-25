import { toast } from "sonner";
import type { useLanguage } from "@/hooks/use-language";
import { messageFromJson } from "@/lib/carrier-errors";
import type { Json } from "@/integrations/supabase/types";

export type T = ReturnType<typeof useLanguage>["t"];

export interface AirtableBaseOption {
  id: string;
  name: string;
}
export interface AirtableTableOption {
  id: string;
  name: string;
  fields?: Array<{ id: string; name: string; type?: string }>;
}

export interface AirtableInvokeData {
  bases?: AirtableBaseOption[];
  tables?: AirtableTableOption[];
  guessedByTable?: Record<string, Record<string, string>>;
}

export interface SyncCounts {
  created?: number;
  duplicates?: number;
  failed?: number;
  fetched?: number;
  errors?: string[];
}

export interface AirtableSyncStatus {
  status: string;
  message: string | null;
  created_at: string;
}

export interface MarketplaceImportResult extends SyncCounts {
  skipped?: number;
  truncated?: boolean;
  nextSince?: string | null;
}

export async function copy(text: string, t: T): Promise<void> {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
    await navigator.clipboard.writeText(text);
    toast.success(t.integrations.copied);
  } catch {
    toast.error(t.integrations.error);
  }
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

export async function readInvokeError(error: unknown, fallback: string): Promise<string> {
  const ctx =
    error && typeof error === "object" && "context" in error
      ? (error as { context?: { clone?: () => Response } }).context
      : undefined;
  if (ctx?.clone) {
    try {
      const message = messageFromJson(await ctx.clone().json());
      if (message) return message;
    } catch {
      // fall through to the generic message
    }
  }
  return fallback;
}

export function stringRecord(value: Json | undefined): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "string") out[key] = item;
  }
  return out;
}

export function pickString(value: unknown, ...keys: string[]): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const item = record[key];
    if (typeof item === "string") return item;
  }
  return null;
}

/** Compact "4 minutes ago" style label for sync-status pills. */
export function relativeWhen(iso: string, lang: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const mins = Math.round((Date.now() - then) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (mins < 1) return rtf.format(0, "minute");
  if (mins < 60) return rtf.format(-mins, "minute");
  const hours = Math.round(mins / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  return rtf.format(-Math.round(hours / 24), "day");
}
