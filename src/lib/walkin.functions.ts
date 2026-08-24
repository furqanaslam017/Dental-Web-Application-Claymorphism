import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/);

export const createWalkinToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      doctor_id: z.string().uuid(),
      appointment_date: dateSchema,
      time_slot: timeSchema.default("00:00"),
      walkin_name: z.string().min(1).max(200),
      walkin_phone: z.string().max(30).optional().default(""),
      service_id: z.string().max(100).optional(),
      reason: z.string().max(500).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const serviceId = data.service_id && data.service_id.trim() && data.service_id.length === 36 ? data.service_id.trim() : null;

    const { data: appt, error } = await supabase
      .from("appointments")
      .insert({
        patient_id: null,
        doctor_id: data.doctor_id,
        service_id: serviceId,
        appointment_date: data.appointment_date,
        time_slot: data.time_slot,
        walkin_name: data.walkin_name.trim(),
        walkin_phone: data.walkin_phone?.trim() || null,
        reason: data.reason ?? null,
        status: "confirmed",
        booked_by: userId,
        booked_by_role: "receptionist",
      })
      .select("id, token_number")
      .single();

    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "walkin.token_created",
      targetTable: "appointments",
      targetId: appt.id,
      metadata: {
        doctor_id: data.doctor_id,
        appointment_date: data.appointment_date,
        walkin_name: data.walkin_name,
        token_number: appt.token_number,
      },
    });

    return { id: appt.id, token_number: appt.token_number };
  });
