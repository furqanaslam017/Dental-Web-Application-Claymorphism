import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const createAppointmentSchema = z.object({
  service_id: z.string().min(1),
  doctor_id: z.string().uuid(),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time_slot: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().max(500).optional(),
});

export const createAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => createAppointmentSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: patient, error: pErr } = await supabase
      .from("patients").select("id").eq("profile_id", userId).maybeSingle();
    if (pErr || !patient) throw new Error("Patient profile not found");

    const { data: appt, error } = await supabase
      .from("appointments")
      .insert({
        patient_id: patient.id,
        doctor_id: data.doctor_id,
        service_id: data.service_id,
        appointment_date: data.appointment_date,
        time_slot: data.time_slot,
        reason: data.reason ?? null,
        status: "confirmed",
        booked_by: userId,
        booked_by_role: "patient",
      })
      .select("id, token_number")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("That slot was just booked. Please pick another time.");
      throw new Error(error.message);
    }

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "appointment.created",
      targetTable: "appointments",
      targetId: appt.id,
      metadata: {
        doctor_id: data.doctor_id,
        appointment_date: data.appointment_date,
        time_slot: data.time_slot,
        token_number: appt.token_number,
      },
    });

    return { id: appt.id, token_number: appt.token_number };

  });

export const cancelAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: before } = await supabase
      .from("appointments")
      .select("status, doctor_id, appointment_date, time_slot, token_number")
      .eq("id", data.id)
      .maybeSingle();

    const { error } = await supabase
      .from("appointments").update({ status: "cancelled" }).eq("id", data.id);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "appointment.cancelled",
      targetTable: "appointments",
      targetId: data.id,
      metadata: {
        from_status: before?.status ?? null,
        to_status: "cancelled",
        doctor_id: before?.doctor_id ?? null,
        appointment_date: before?.appointment_date ?? null,
        time_slot: before?.time_slot ?? null,
        token_number: before?.token_number ?? null,
      },
    });

    return { ok: true };
  });

/** Staff: change an appointment status (check-in, complete, cancel, no-show) with audit trail. */
export const setAppointmentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum([
          "pending",
          "confirmed",
          "checked_in",
          "in_progress",
          "completed",
          "cancelled",
          "no_show",
        ]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: before } = await supabase
      .from("appointments")
      .select("status, doctor_id, appointment_date, time_slot, token_number")
      .eq("id", data.id)
      .maybeSingle();

    const { error } = await supabase
      .from("appointments")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ status: data.status as any })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: `appointment.status_${data.status}`,
      targetTable: "appointments",
      targetId: data.id,
      metadata: {
        from_status: before?.status ?? null,
        to_status: data.status,
        doctor_id: before?.doctor_id ?? null,
        appointment_date: before?.appointment_date ?? null,
        time_slot: before?.time_slot ?? null,
        token_number: before?.token_number ?? null,
      },
    });

    return { ok: true };
  });

/** Patient or staff: move an appointment to a new date/time. A fresh token is
 *  issued for the new day and the patient is alerted on their opted-in channels. */
export const rescheduleAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        time_slot: z.string().regex(/^\d{2}:\d{2}$/),
        doctor_id: z.string().uuid().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: before, error: bErr } = await supabase
      .from("appointments")
      .select("id, appointment_date, time_slot, doctor_id, token_number, reschedule_count, patients(profile_id)")
      .eq("id", data.id)
      .maybeSingle();
    if (bErr || !before) throw new Error("Appointment not found");

    const doctorId = data.doctor_id ?? before.doctor_id;

    // Slot must be free for that doctor.
    const { data: clash } = await supabase
      .from("appointments")
      .select("id")
      .eq("doctor_id", doctorId)
      .eq("appointment_date", data.appointment_date)
      .eq("time_slot", data.time_slot)
      .neq("id", data.id)
      .not("status", "in", "(cancelled,no_show)")
      .maybeSingle();
    if (clash) throw new Error("That slot is already taken. Please pick another time.");

    // Re-issue a token for the new day.
    const { data: sameDay } = await supabase
      .from("appointments")
      .select("token_number")
      .eq("doctor_id", doctorId)
      .eq("appointment_date", data.appointment_date)
      .order("token_number", { ascending: false })
      .limit(1);
    const nextToken =
      ((sameDay?.[0] as { token_number: number | null } | undefined)?.token_number ?? 0) + 1;

    const { error } = await supabase
      .from("appointments")
      .update({
        appointment_date: data.appointment_date,
        time_slot: data.time_slot,
        doctor_id: doctorId,
        token_number: nextToken,
        status: "confirmed",
        previous_date: before.appointment_date,
        previous_time_slot: before.time_slot,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        reschedule_count: ((before as any).reschedule_count ?? 0) + 1,
        reminder_sent_at: null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "appointment.rescheduled",
      targetTable: "appointments",
      targetId: data.id,
      metadata: {
        from_date: before.appointment_date,
        from_time: before.time_slot,
        to_date: data.appointment_date,
        to_time: data.time_slot,
        doctor_id: doctorId,
        from_token: before.token_number ?? null,
        to_token: nextToken,
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const patientProfile = (before as any).patients?.profile_id as string | undefined;
    if (patientProfile) {
      const { notifyUser } = await import("./alerts.server");
      await notifyUser(supabase, {
        userId: patientProfile,
        title: "Appointment rescheduled",
        message: `Your visit moved to ${data.appointment_date} at ${data.time_slot}. Your new token is #${nextToken}.`,
        type: "appointment",
        link: "/my-appointments",
        channels: { email: true, sms: true },
      });
    }

    return { ok: true, token_number: nextToken, appointment_date: data.appointment_date, time_slot: data.time_slot };
  });
