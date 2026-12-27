// Transport-agnostic MCP (Model Context Protocol) JSON-RPC 2.0 core shared by
// the Supabase edge function and the local stdio runner. Pure TypeScript with
// no framework imports so Node and Deno can both execute it.

export const SERVER_NAME = "codyou";
export const SERVER_VERSION = "1.0.0";
export const LATEST_PROTOCOL_VERSION = "2025-06-18";
export const SUPPORTED_PROTOCOL_VERSIONS: readonly string[] = [
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
];

export type JsonRpcId = string | number | null;

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result?: unknown;
  error?: JsonRpcError;
}

export interface McpToolAnnotations {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: McpToolAnnotations;
}

export interface McpToolCallResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpHandler {
  serverInfo: { name: string; version: string };
  instructions: string;
  listTools(): McpToolDefinition[];
  callTool(name: string, args: Record<string, unknown>): Promise<McpToolCallResult>;
}

export interface McpResponse {
  /** HTTP status for the Streamable HTTP transport (200 JSON, 202 notification). */
  status: number;
  /** JSON-RPC response payload, or null for 202 Accepted notifications. */
  body: unknown;
}

const JSONRPC_VERSION = "2.0";
const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeId(value: unknown): JsonRpcId {
  return typeof value === "string" || typeof value === "number" ? value : null;
}

export function rpcError(id: JsonRpcId, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: JSONRPC_VERSION, id, error: { code, message } };
}

/** JSON-RPC error returned by transports when the request body is not valid JSON. */
export function parseErrorResponse(): JsonRpcResponse {
  return rpcError(null, PARSE_ERROR, "Parse error: request body is not valid JSON");
}

export function toolErrorResult(message: string): McpToolCallResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

export function jsonToolResult(data: unknown): McpToolCallResult {
  const structured: Record<string, unknown> = isRecord(data) ? data : { result: data };
  return {
    content: [{ type: "text", text: JSON.stringify(structured, null, 2) }],
    structuredContent: structured,
  };
}

function negotiateProtocolVersion(params: unknown): string {
  const requested = isRecord(params) ? params["protocolVersion"] : undefined;
  if (typeof requested === "string" && SUPPORTED_PROTOCOL_VERSIONS.includes(requested)) {
    return requested;
  }
  return LATEST_PROTOCOL_VERSION;
}

function initializeResult(handler: McpHandler, params: unknown): Record<string, unknown> {
  return {
    protocolVersion: negotiateProtocolVersion(params),
    capabilities: {
      tools: { listChanged: false },
    },
    serverInfo: handler.serverInfo,
    instructions: handler.instructions,
  };
}

async function callTool(
  handler: McpHandler,
  id: JsonRpcId,
  params: unknown,
): Promise<JsonRpcResponse> {
  if (!isRecord(params) || typeof params["name"] !== "string") {
    return rpcError(id, INVALID_PARAMS, "tools/call requires a tool name");
  }
  const name = params["name"];
  const rawArgs = params["arguments"] ?? {};
  if (!isRecord(rawArgs)) {
    return rpcError(id, INVALID_PARAMS, "tools/call arguments must be an object");
  }
  const known = handler.listTools().some((tool) => tool.name === name);
  if (!known) {
    return rpcError(id, INVALID_PARAMS, `Unknown tool: ${name}`);
  }
  try {
    const result = await handler.callTool(name, rawArgs);
    return { jsonrpc: JSONRPC_VERSION, id, result };
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : String(error);
    return { jsonrpc: JSONRPC_VERSION, id, result: toolErrorResult(message) };
  }
}

async function handleSingleMessage(
  handler: McpHandler,
  message: unknown,
): Promise<JsonRpcResponse | null> {
  if (!isRecord(message) || message["jsonrpc"] !== JSONRPC_VERSION) {
    return rpcError(null, INVALID_REQUEST, "Invalid JSON-RPC 2.0 request");
  }
  const method = message["method"];
  if (typeof method !== "string" || !method) {
    return rpcError(normalizeId(message["id"]), INVALID_REQUEST, "Invalid JSON-RPC 2.0 request");
  }
  // Notifications (no id) such as notifications/initialized get no response body.
  if (!("id" in message) || message["id"] === undefined) {
    return null;
  }
  const id = normalizeId(message["id"]);
  const params = message["params"];

  switch (method) {
    case "initialize":
      return { jsonrpc: JSONRPC_VERSION, id, result: initializeResult(handler, params) };
    case "ping":
      return { jsonrpc: JSONRPC_VERSION, id, result: {} };
    case "tools/list":
      return { jsonrpc: JSONRPC_VERSION, id, result: { tools: handler.listTools() } };
    case "tools/call":
      return await callTool(handler, id, params);
    case "resources/list":
      return { jsonrpc: JSONRPC_VERSION, id, result: { resources: [] } };
    case "prompts/list":
      return { jsonrpc: JSONRPC_VERSION, id, result: { prompts: [] } };
    default:
      return rpcError(id, METHOD_NOT_FOUND, `Method not found: ${method}`);
  }
}

/**
 * Handles one JSON-RPC payload: a single message, a batch array (2025-03-26
 * clients), or a notification. Returns the HTTP status + JSON body the
 * transport should send back.
 */
export async function handleMcpRequest(
  handler: McpHandler,
  payload: unknown,
): Promise<McpResponse> {
  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      return {
        status: 400,
        body: rpcError(null, INVALID_REQUEST, "Invalid Request: empty batch"),
      };
    }
    const responses: JsonRpcResponse[] = [];
    for (const item of payload) {
      const response = await handleSingleMessage(handler, item);
      if (response) responses.push(response);
    }
    if (responses.length === 0) return { status: 202, body: null };
    return { status: 200, body: responses };
  }
  const response = await handleSingleMessage(handler, payload);
  if (response === null) return { status: 202, body: null };
  return { status: 200, body: response };
}
