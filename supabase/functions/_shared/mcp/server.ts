// Wires the MCP protocol core to the COD YOU tool catalog. Transport code
// (HTTP edge function, local stdio runner) only needs to call `handleMcpRequest`.

import type { McpHandler, McpToolCallResult, McpToolDefinition } from "./protocol.ts";
import { SERVER_NAME, SERVER_VERSION } from "./protocol.ts";
import type { McpToolContext } from "./tools.ts";
import { executeMcpTool, MCP_TOOLS } from "./tools.ts";

export const MCP_INSTRUCTIONS = [
  "COD YOU is a cash-on-delivery (COD) order and store management app for Algerian merchants. All money amounts are in Algerian dinars (DZD).",
  "Order statuses: new, confirmed, shipped, delivered, returned, canceled. Confirmation call outcomes: pending, answered, no_answer, postponed, refused.",
  "Dates are YYYY-MM-DD in Algeria time (UTC+1). Order numbers look like DZ-1042; any tool accepting `order` takes either the UUID or the order number.",
  "Typical flow: list_orders -> get_order -> record_confirmation -> update_order_status (e.g. confirmed, shipped, delivered) -> track_shipment. To ship with a connected carrier (e.g. ZR Express), use send_order_to_carrier instead of only changing the status: it creates the parcel, stores tracking/label and moves the order to shipped.",
  "Use profit_summary for revenue/profit questions, list_products and adjust_stock for inventory, get_customer for customer history and blacklist checks, list_expenses and add_expense for spending.",
  "Tools only ever access the store that authorized this connection (COD YOU API key or OAuth app). Before creating, updating or changing the status of orders or stock on the merchant's behalf, confirm the intended action with the user. Sending an order to a carrier creates a real parcel and may cost money, so always confirm the carrier, delivery type (home/desk) and pickup hub first.",
].join("\n");

export interface CreateMcpHandlerOptions {
  client: any;
  ctx: McpToolContext;
}

export function createMcpHandler(options: CreateMcpHandlerOptions): McpHandler {
  const { client, ctx } = options;
  return {
    serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
    instructions: MCP_INSTRUCTIONS,
    listTools(): McpToolDefinition[] {
      return MCP_TOOLS;
    },
    callTool(name: string, args: Record<string, unknown>): Promise<McpToolCallResult> {
      return executeMcpTool(client, ctx, name, args);
    },
  };
}
