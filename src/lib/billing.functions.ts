import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Staff: issue an invoice for a patient (optionally tied to an appointment). */
export const createInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        patient_id: z.string().uuid(),
        appointment_id: z.string().uuid().nullable().optional(),
        amount: z.number().min(0).max(10_000_000),
        status: z.enum(["unpaid", "paid", "refunded"]).default("unpaid"),
        payment_method: z.string().max(60).nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("invoices")
      .insert({
        patient_id: data.patient_id,
        appointment_id: data.appointment_id ?? null,
        amount: data.amount,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        status: data.status as any,
        payment_method: data.payment_method ?? null,
        notes: data.notes ?? null,
        issued_by: userId,
      })
      .select("id, amount, status")
      .single();
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "invoice.created",
      targetTable: "invoices",
      targetId: row.id,
      metadata: {
        amount: data.amount,
        status: data.status,
        appointment_id: data.appointment_id ?? null,
      },
    });

    return { id: row.id };
  });

/** Staff: mark an invoice paid / unpaid / refunded. */
export const setInvoiceStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["unpaid", "paid", "refunded"]),
        payment_method: z.string().max(60).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("invoices")
      .update({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        status: data.status as any,
        ...(data.payment_method !== undefined ? { payment_method: data.payment_method } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "invoice.status_changed",
      targetTable: "invoices",
      targetId: data.id,
      metadata: { status: data.status },
    });

    return { ok: true };
  });
