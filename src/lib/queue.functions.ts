import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Look up the patient profile behind a token so we can alert them. */
async function patientForToken(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  doctorId: string,
  date: string,
  token: number,
) {
  const { data } = await supabase
    .from("appointments")
    .select("id, token_number, time_slot, patients(profile_id)")
    .eq("doctor_id", doctorId)
    .eq("appointment_date", date)
    .eq("token_number", token)
    .maybeSingle();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data as any) ?? null;
}

/** Staff: set/advance the currently-serving token for a doctor on a given day. */
export const setCurrentToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        doctor_id: z.string().uuid(),
        queue_date: dateSchema,
        current_token: z.number().int().min(0).max(500),
        reason: z.string().max(200).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: prev } = await supabase
      .from("clinic_queue")
      .select("current_token")
      .eq("doctor_id", data.doctor_id)
      .eq("queue_date", data.queue_date)
      .maybeSingle();

    const isReset = data.current_token === 0;
    const { error } = await supabase.from("clinic_queue").upsert(
      {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        current_token: data.current_token,
        ...(isReset ? { last_reset_reason: data.reason ?? null } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "doctor_id,queue_date" },
    );
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: isReset ? "queue.reset" : "queue.set_token",
      targetTable: "clinic_queue",
      targetId: data.doctor_id,
      metadata: {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        from_token: prev?.current_token ?? null,
        to_token: data.current_token,
        reason: data.reason ?? null,
      },
    });

    return { ok: true, current_token: data.current_token };
  });

/** Staff: bump the currently-serving token by one and alert that patient. */
export const advanceToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ doctor_id: z.string().uuid(), queue_date: dateSchema }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("clinic_queue")
      .select("current_token, is_paused")
      .eq("doctor_id", data.doctor_id)
      .eq("queue_date", data.queue_date)
      .maybeSingle();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((row as any)?.is_paused) throw new Error("Queue is paused — resume it before calling the next patient.");

    const next = (row?.current_token ?? 0) + 1;
    const { error } = await supabase.from("clinic_queue").upsert(
      {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        current_token: next,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "doctor_id,queue_date" },
    );
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "queue.call_next",
      targetTable: "clinic_queue",
      targetId: data.doctor_id,
      metadata: {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        from_token: row?.current_token ?? 0,
        to_token: next,
      },
    });

    // Alert the patient whose token was just called, and the one after them.
    const { notifyUser } = await import("./alerts.server");
    const called = await patientForToken(supabase, data.doctor_id, data.queue_date, next);
    if (called?.patients?.profile_id) {
      await notifyUser(supabase, {
        userId: called.patients.profile_id,
        title: `It's your turn — token #${next}`,
        message: "The clinic is ready for you. Please head to the treatment room.",
        type: "queue",
        link: `/queue?d=${data.doctor_id}&t=${next}`,
        channels: { email: true, sms: true },
      });
    }
    const upNext = await patientForToken(supabase, data.doctor_id, data.queue_date, next + 1);
    if (upNext?.patients?.profile_id) {
      await notifyUser(supabase, {
        userId: upNext.patients.profile_id,
        title: `You're next — token #${next + 1}`,
        message: "Please make your way to the clinic; you'll be called shortly.",
        type: "queue",
        link: `/queue?d=${data.doctor_id}&t=${next + 1}`,
        channels: { sms: true },
      });
    }

    return { ok: true, current_token: next };
  });

/** Staff: pause or resume a doctor's queue with a reason patients can see. */
export const setQueuePaused = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        doctor_id: z.string().uuid(),
        queue_date: dateSchema,
        is_paused: z.boolean(),
        reason: z.string().max(200).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("clinic_queue")
      .select("current_token")
      .eq("doctor_id", data.doctor_id)
      .eq("queue_date", data.queue_date)
      .maybeSingle();

    const { error } = await supabase.from("clinic_queue").upsert(
      {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        current_token: row?.current_token ?? 0,
        is_paused: data.is_paused,
        pause_reason: data.is_paused ? (data.reason ?? "Short break") : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "doctor_id,queue_date" },
    );
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: data.is_paused ? "queue.paused" : "queue.resumed",
      targetTable: "clinic_queue",
      targetId: data.doctor_id,
      metadata: {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        reason: data.reason ?? null,
      },
    });

    return { ok: true, is_paused: data.is_paused };
  });

/** Staff: tune the average consultation length so patient ETAs stay accurate. */
export const setQueueAvgMinutes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        doctor_id: z.string().uuid(),
        queue_date: dateSchema,
        avg_minutes: z.number().int().min(3).max(120),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("clinic_queue")
      .select("current_token, avg_minutes")
      .eq("doctor_id", data.doctor_id)
      .eq("queue_date", data.queue_date)
      .maybeSingle();

    const { error } = await supabase.from("clinic_queue").upsert(
      {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        current_token: row?.current_token ?? 0,
        avg_minutes: data.avg_minutes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "doctor_id,queue_date" },
    );
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "queue.eta_changed",
      targetTable: "clinic_queue",
      targetId: data.doctor_id,
      metadata: {
        doctor_id: data.doctor_id,
        queue_date: data.queue_date,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        from_avg: (row as any)?.avg_minutes ?? 15,
        to_avg: data.avg_minutes,
      },
    });

    return { ok: true, avg_minutes: data.avg_minutes };
  });
