// Lovable AI gateway client (OpenAI-compatible chat completions).
// The gateway key stays server-side: only edge functions import this module,
// never browser code. Every call is best-effort — the confirmation agent has a
// deterministic fallback, so a missing key or a gateway error never breaks the
// request.

export type EnvLike = Record<string, string | undefined>;

/**
 * Reads an environment variable without touching `Deno` at module load, so the
 * module stays importable from the Vitest (Node) test runner.
 */
export function readEnv(key: string, env?: EnvLike): string | undefined {
  if (env && key in env) return env[key];
  const holder = globalThis as {
    Deno?: { env?: { get(name: string): string | undefined } };
  };
  return holder.Deno?.env?.get(key);
}

export interface AiGatewayConfig {
  apiKey: string;
  url: string;
  model: string;
}

const DEFAULT_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-2.5-flash";

export function aiGatewayConfig(env?: EnvLike): AiGatewayConfig {
  return {
    apiKey: (readEnv("LOVABLE_API_KEY", env) ?? "").trim(),
    url: (readEnv("LOVABLE_AI_URL", env) ?? "").trim() || DEFAULT_GATEWAY_URL,
    model: (readEnv("LOVABLE_AI_MODEL", env) ?? "").trim() || DEFAULT_MODEL,
  };
}

export function isAiConfigured(env?: EnvLike): boolean {
  return aiGatewayConfig(env).apiKey.length > 0;
}

export interface AiChatResult {
  ok: boolean;
  content?: string;
  error?: string;
}

export interface AiChatOptions {
  system: string;
  user: string;
  env?: EnvLike | undefined;
  fetchImpl?: typeof fetch | undefined;
  timeoutMs?: number | undefined;
  temperature?: number | undefined;
  maxTokens?: number | undefined;
  json?: boolean | undefined;
}

const DEFAULT_TIMEOUT_MS = 8000;

/** Calls the gateway once. Returns `{ ok: false }` on any failure or timeout. */
export async function aiChat(options: AiChatOptions): Promise<AiChatResult> {
  const config = aiGatewayConfig(options.env);
  if (!config.apiKey) return { ok: false, error: "ai_not_configured" };

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  const body: Record<string, unknown> = {
    model: config.model,
    temperature: options.temperature ?? 0.2,
    max_tokens: options.maxTokens ?? 400,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
  };
  if (options.json) body["response_format"] = { type: "json_object" };

  try {
    const response = await fetchImpl(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: unknown;
    } | null;
    if (!response.ok) {
      return { ok: false, error: `gateway_${response.status}` };
    }
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return { ok: false, error: "empty_response" };
    }
    return { ok: true, content: content.trim() };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return { ok: false, error: aborted ? "timeout" : "request_failed" };
  } finally {
    clearTimeout(timer);
  }
}

/** Strips ```json fences and parses the first JSON object in the content. */
export function parseJsonContent(content: string): Record<string, unknown> | null {
  const cleaned = content
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const candidates = [cleaned];
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) candidates.push(cleaned.slice(start, end + 1));
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/** Asks the gateway for a JSON object and returns it, or null on any failure. */
export async function aiChatJson(options: AiChatOptions): Promise<Record<string, unknown> | null> {
  const result = await aiChat({ ...options, json: true });
  if (!result.ok || !result.content) return null;
  return parseJsonContent(result.content);
}
