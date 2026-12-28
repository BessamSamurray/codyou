import { describe, expect, it } from "vitest";
import {
  applyConfirmationIntent,
  classifyReply,
  classifyReplyRules,
  confirmationTemplate,
  draftConfirmationMessage,
  intentToUpdate,
  normalizeIntent,
} from "../../supabase/functions/_shared/ai-confirmation.ts";

const GATEWAY_ENV = { LOVABLE_API_KEY: "test-key" };

/** Minimal fetch stub that returns a chat-completions payload. */
function gatewayFetch(content: string) {
  return async () =>
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

/** Tiny in-memory Supabase fake covering the queries the agent makes. */
function makeAdmin(options: {
  order?: Record<string, unknown> | null;
  updateError?: { message: string } | null;
}) {
  const events: Array<Record<string, unknown>> = [];
  const updates: Array<Record<string, unknown>> = [];
  const state: { table: string; op: string } = { table: "", op: "select" };

  const builder: any = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: async () =>
      state.table === "orders"
        ? { data: options.order ?? null, error: null }
        : { data: null, error: null },
    single: async () =>
      state.table === "orders" && state.op === "select"
        ? { data: options.order ?? null, error: null }
        : { data: null, error: null },
    update: (payload: Record<string, unknown>) => {
      state.op = "update";
      updates.push(payload);
      return builder;
    },
    insert: async (payload: Record<string, unknown>) => {
      events.push(payload);
      return { error: null };
    },
    then: (resolve: (value: unknown) => unknown) => resolve({ error: options.updateError ?? null }),
  };

  const admin = {
    from: (table: string) => {
      state.table = table;
      state.op = "select";
      return builder;
    },
  };
  return { admin, events, updates };
}

describe("AI confirmation rules", () => {
  it("maps 1/2 to confirm/cancel", () => {
    expect(classifyReplyRules("1")).toBe("confirm");
    expect(classifyReplyRules("2")).toBe("cancel");
  });

  it("classifies Arabic, Darija, French and English replies", () => {
    expect(classifyReplyRules("نعم أكد الطلب")).toBe("confirm");
    expect(classifyReplyRules("oui je confirme")).toBe("confirm");
    expect(classifyReplyRules("yes please")).toBe("confirm");
    expect(classifyReplyRules("لا شكرا")).toBe("cancel");
    expect(classifyReplyRules("annuler s'il vous plait")).toBe("cancel");
    expect(classifyReplyRules("الرقم غلط")).toBe("wrong_number");
    expect(classifyReplyRules("ناجل غدا")).toBe("reschedule");
    expect(classifyReplyRules("مرحبا كيف حالك")).toBe("unclear");
    expect(classifyReplyRules("")).toBe("unclear");
  });

  it("normalizes AI intent aliases", () => {
    expect(normalizeIntent("Confirmed")).toBe("confirm");
    expect(normalizeIntent("REJECT")).toBe("cancel");
    expect(normalizeIntent("postpone")).toBe("reschedule");
    expect(normalizeIntent("wrong-number")).toBe("wrong_number");
    expect(normalizeIntent("unknown")).toBe("unclear");
    expect(normalizeIntent("banana")).toBeNull();
  });
});

describe("classifyReply", () => {
  it("falls back to the rules when AI is disabled", async () => {
    const result = await classifyReply("لا أريد", { useAi: false });
    expect(result).toEqual({ intent: "cancel", confidence: 1, source: "rules" });
  });

  it("uses the gateway classification when configured", async () => {
    const result = await classifyReply("je veux annuler svp", {
      env: GATEWAY_ENV,
      fetchImpl: gatewayFetch('{"intent":"cancel","confidence":0.93,"summary":"refuse"}') as any,
      useAi: true,
    });
    expect(result.intent).toBe("cancel");
    expect(result.source).toBe("ai");
    expect(result.confidence).toBeCloseTo(0.93);
  });

  it("falls back to the rules when the gateway reply is unparseable", async () => {
    const result = await classifyReply("1", {
      env: GATEWAY_ENV,
      fetchImpl: gatewayFetch("not json") as any,
      useAi: true,
    });
    expect(result.source).toBe("rules");
    expect(result.intent).toBe("confirm");
  });
});

describe("confirmation messages", () => {
  it("builds the Arabic template with the order details", () => {
    const message = confirmationTemplate({
      customerName: "أحمد",
      orderNumber: "1001",
      product: "حذاء",
      total: 4500,
      storeName: "متجر",
    });
    expect(message).toContain("أحمد");
    expect(message).toContain("1001");
    expect(message).toContain("4500");
    expect(message).toContain('"1"');
    expect(message).toContain('"2"');
  });

  it("uses the template when AI is disabled and the draft when enabled", async () => {
    const fallback = await draftConfirmationMessage(
      { customerName: "Sara", orderNumber: "9", total: 1200 },
      { useAi: false },
    );
    expect(fallback.source).toBe("template");

    const drafted = await draftConfirmationMessage(
      { customerName: "Sara", orderNumber: "9", total: 1200 },
      {
        env: GATEWAY_ENV,
        fetchImpl: gatewayFetch("أكد طلبك رقم 9 بالرد بـ 1") as any,
        useAi: true,
      },
    );
    expect(drafted).toEqual({ message: "أكد طلبك رقم 9 بالرد بـ 1", source: "ai" });
  });
});

describe("applyConfirmationIntent", () => {
  it("confirms a new order and logs an event", async () => {
    const { admin, events, updates } = makeAdmin({
      order: { id: "o1", status: "new", payload: {} },
    });
    const result = await applyConfirmationIntent(admin, {
      storeId: "s1",
      orderId: "o1",
      intent: "confirm",
      reply: "1",
      source: "rules",
    });
    expect(result).toMatchObject({ changed: true, status: "confirmed", reviewNeeded: false });
    expect(updates[0]!["status"]).toBe("confirmed");
    expect(events[0]).toMatchObject({ type: "ai_confirmation_confirmed", to_status: "confirmed" });
  });

  it("cancels a new order and flags it for review", async () => {
    const { admin, events } = makeAdmin({ order: { id: "o2", status: "new", payload: {} } });
    const result = await applyConfirmationIntent(admin, {
      storeId: "s1",
      orderId: "o2",
      intent: "cancel",
      reply: "لا",
      source: "ai",
    });
    expect(result).toMatchObject({ changed: true, status: "canceled", reviewNeeded: true });
    expect(events[0]!["type"]).toBe("ai_confirmation_canceled");
  });

  it("keeps the status for reschedule but flags review", async () => {
    const { admin, events } = makeAdmin({ order: { id: "o3", status: "new", payload: {} } });
    const result = await applyConfirmationIntent(admin, {
      storeId: "s1",
      orderId: "o3",
      intent: "reschedule",
      reply: "غدا",
      source: "ai",
    });
    expect(result).toMatchObject({ changed: true, status: "new", reviewNeeded: true });
    expect(events[0]).toMatchObject({ type: "ai_confirmation_reschedule", to_status: null });
  });

  it("reports a missing order without touching anything", async () => {
    const { admin, events } = makeAdmin({ order: null });
    const result = await applyConfirmationIntent(admin, {
      storeId: "s1",
      orderId: "missing",
      intent: "confirm",
    });
    expect(result).toMatchObject({ changed: false, reason: "order_not_found" });
    expect(events).toHaveLength(0);
  });

  it("maps each intent to its status and review flag", () => {
    expect(intentToUpdate("confirm")).toMatchObject({ status: "confirmed", reviewNeeded: false });
    expect(intentToUpdate("wrong_number").status).toBeNull();
    expect(intentToUpdate("unclear").reviewNeeded).toBe(true);
  });
});
