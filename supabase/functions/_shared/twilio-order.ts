export interface CallRow {
  id: string;
  order_id: string;
  store_id: string;
  provider_call_id: string | null;
  result: string | null;
  choice: string | null;
  status: string;
}

export async function upsertCallRow(
  admin: any,
  input: {
    providerCallId: string;
    orderId: string;
    storeId: string;
    fromNumber?: string | null;
    toNumber?: string | null;
    status: string;
    result?: string | null;
    choice?: string | null;
    timestamp?: string;
  },
): Promise<CallRow | null> {
  const { data: existing } = await admin
    .from("order_calls")
    .select("*")
    .eq("provider_call_id", input.providerCallId)
    .maybeSingle();

  if (existing) {
    const { data: updated, error } = await admin
      .from("order_calls")
      .update({
        status: input.status,
        result: input.result ?? existing.result,
        choice: input.choice ?? existing.choice,
        last_event_at: input.timestamp ?? new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) {
      console.error("Failed to update call row:", error.message);
      return null;
    }
    return (updated as CallRow | null) ?? existing;
  }

  const { data: inserted, error } = await admin
    .from("order_calls")
    .insert({
      order_id: input.orderId,
      store_id: input.storeId,
      provider_call_id: input.providerCallId,
      from_number: input.fromNumber ?? null,
      to_number: input.toNumber ?? null,
      status: input.status,
      result: input.result ?? null,
      choice: input.choice ?? null,
      attempted_at: input.timestamp ?? new Date().toISOString(),
      last_event_at: input.timestamp ?? new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error) {
    // Another callback may have inserted the same CallSid concurrently.
    const { data: raced } = await admin
      .from("order_calls")
      .select("*")
      .eq("provider_call_id", input.providerCallId)
      .maybeSingle();
    if (raced) {
      const { data: updated, error: updateError } = await admin
        .from("order_calls")
        .update({
          status: input.status,
          result: input.result ?? (raced as CallRow).result,
          choice: input.choice ?? (raced as CallRow).choice,
          last_event_at: input.timestamp ?? new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", raced.id)
        .select("*")
        .single();
      return (updated as CallRow | null) ?? (raced as CallRow);
    }
    console.error("Failed to insert call row:", error.message);
    return null;
  }
  return inserted as CallRow;
}

export async function logCallEvent(
  admin: any,
  input: {
    storeId: string;
    orderId: string;
    userId: string | null;
    type: string;
    note?: string | null;
    toStatus?: string | null;
  },
): Promise<void> {
  const { error } = await admin.from("order_events").insert({
    order_id: input.orderId,
    store_id: input.storeId,
    type: input.type,
    note: input.note ?? null,
    to_status: input.toStatus ?? null,
    user_id: input.userId,
  });
  if (error) console.error("Failed to log call event:", error.message);
}

export async function applyCallResult(
  admin: any,
  input: {
    storeId: string;
    orderId: string;
    call: CallRow;
    result: "answered" | "refused" | "no_answer" | "failed";
    choice?: string | null;
  },
): Promise<{ changed: boolean; reason?: string }> {
  if (input.call.result) return { changed: false, reason: "already_recorded" };

  const { data: order } = await admin
    .from("orders")
    .select("id, status, payload")
    .eq("id", input.orderId)
    .eq("store_id", input.storeId)
    .single();
  if (!order) return { changed: false, reason: "order_not_found" };

  const payload = (order.payload ?? {}) as Record<string, unknown>;
  const flags = (payload.flags ?? {}) as Record<string, unknown>;
  const now = new Date().toISOString();
  const nextPayload: Record<string, unknown> = {
    ...payload,
    flags: {
      ...flags,
      last_call_result: input.result,
      last_call_at: now,
      review_needed: input.result === "refused" ? true : flags.review_needed,
    },
  };

  let statusUpdate: { status: string; payload: Record<string, unknown> } | null = null;
  if (input.result === "answered" && order.status === "new") {
    statusUpdate = { status: "confirmed", payload: nextPayload };
  } else {
    statusUpdate = { status: order.status, payload: nextPayload };
  }

  const { error: updateError } = await admin
    .from("orders")
    .update({ status: statusUpdate.status, payload: statusUpdate.payload })
    .eq("id", input.orderId)
    .eq("store_id", input.storeId);
  if (updateError) {
    console.error("Failed to update order from call result:", updateError.message);
    return { changed: false, reason: "update_failed" };
  }

  await admin
    .from("order_calls")
    .update({
      result: input.result,
      choice: input.choice ?? input.call.choice,
    })
    .eq("id", input.call.id);

  return { changed: true };
}
