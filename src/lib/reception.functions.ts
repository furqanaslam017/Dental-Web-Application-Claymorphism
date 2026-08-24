import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Reception: register a walk-in patient (creates a login-ready patient account). */
export const registerWalkInPatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        full_name: z.string().trim().min(2).max(120),
        phone: z.string().trim().min(6).max(30),
        email: z.string().trim().email().max(190).optional().or(z.literal("")),
        gender: z.string().max(30).optional(),
        date_of_birth: z.string().max(20).optional(),
        address: z.string().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isStaff } = await supabase.rpc("current_user_has_any_role", {
      _roles: ["receptionist", "admin", "superadmin"] as unknown as never,
    });
    if (!isStaff) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email?.trim()
      ? data.email.trim()
      : `walkin.${data.phone.replace(/\D/g, "")}.${Date.now().toString(36)}@walkin.verdant.local`;
    const password = `Vd-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name, phone: data.phone },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not register patient");

    await supabaseAdmin
      .from("profiles")
      .update({ full_name: data.full_name, phone: data.phone })
      .eq("id", created.user.id);

    const { data: patient } = await supabaseAdmin
      .from("patients")
      .update({
        gender: data.gender || null,
        date_of_birth: data.date_of_birth || null,
        address: data.address || null,
      })
      .eq("profile_id", created.user.id)
      .select("id")
      .maybeSingle();

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "patient.walkin_registered",
      targetTable: "patients",
      targetId: (patient?.id as string) ?? null,
      metadata: { full_name: data.full_name, phone: data.phone },
    });

    return { patientId: (patient?.id as string) ?? null, email, tempPassword: password };
  });

/** Reception: update a patient's basic contact details. */
export const updatePatientBasics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        patient_id: z.string().uuid(),
        full_name: z.string().trim().min(2).max(120),
        phone: z.string().trim().max(30).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: patient, error: pErr } = await supabase
      .from("patients")
      .select("profile_id")
      .eq("id", data.patient_id)
      .maybeSingle();
    if (pErr || !patient) throw new Error("Patient not found");

    const { error } = await supabase
      .from("profiles")
      .update({ full_name: data.full_name, ...(data.phone !== undefined ? { phone: data.phone } : {}) })
      .eq("id", patient.profile_id as string);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "patient.basics_updated",
      targetTable: "patients",
      targetId: data.patient_id,
      metadata: { full_name: data.full_name },
    });
    return { ok: true };
  });
