import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Resolves the signed-in user's own patient row id. */
export const getMyPatientId = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase.from("patients").select("id").eq("profile_id", userId).maybeSingle();
    return { patientId: (data?.id as string | undefined) ?? null };
  });

/** Patient: update own medical history fields. */
export const saveMedicalHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        date_of_birth: z.string().max(20).nullable().optional(),
        gender: z.string().max(30).nullable().optional(),
        blood_group: z.string().max(10).nullable().optional(),
        address: z.string().max(400).nullable().optional(),
        emergency_contact: z.string().max(120).nullable().optional(),
        allergies: z.string().max(2000).nullable().optional(),
        chronic_conditions: z.string().max(2000).nullable().optional(),
        current_medications: z.string().max(2000).nullable().optional(),
        medical_history: z.string().max(4000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const patch = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, v === "" ? null : v]),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ) as any;
    const { error } = await supabase.from("patients").update(patch).eq("profile_id", userId);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "patient.history_updated",
      targetTable: "patients",
      metadata: { fields: Object.keys(patch) },
    });
    return { ok: true };
  });

/** Returns a signed Cloudinary upload ticket for the given patient folder. */
export const signRecordUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ patientId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    // RLS: this row is only visible to the owner or clinic staff.
    const { data: patient } = await supabase.from("patients").select("id").eq("id", data.patientId).maybeSingle();
    if (!patient) throw new Error("Not allowed to upload for this patient");

    const { cloudinaryConfig, signUploadParams } = await import("./cloudinary.server");
    const cfg = cloudinaryConfig();
    if (!cfg) throw new Error("File uploads are not configured for this clinic yet");

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `verdant-dental/patients/${data.patientId}`;
    const signature = await signUploadParams({ folder, timestamp: String(timestamp) }, cfg.apiSecret);

    return { cloudName: cfg.cloudName, apiKey: cfg.apiKey, timestamp, folder, signature };
  });

/** Saves an uploaded X-ray / report against a patient record. */
export const saveRecordFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        patient_id: z.string().uuid(),
        treatment_id: z.string().uuid().nullable().optional(),
        kind: z.enum(["xray", "report", "photo", "other"]).default("report"),
        title: z.string().trim().min(1).max(160),
        url: z.string().url().max(1000),
        public_id: z.string().max(300).nullable().optional(),
        resource_type: z.string().max(30).nullable().optional(),
        mime_type: z.string().max(120).nullable().optional(),
        bytes: z.number().int().min(0).max(50_000_000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("patient_files")
      .insert({
        patient_id: data.patient_id,
        treatment_id: data.treatment_id ?? null,
        kind: data.kind,
        title: data.title,
        url: data.url,
        public_id: data.public_id ?? null,
        resource_type: data.resource_type ?? null,
        mime_type: data.mime_type ?? null,
        bytes: data.bytes ?? null,
        uploaded_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "patient.file_uploaded",
      targetTable: "patient_files",
      targetId: row.id,
      metadata: { kind: data.kind, title: data.title },
    });
    return { id: row.id as string };
  });

export const deleteRecordFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("patient_files").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "patient.file_deleted",
      targetTable: "patient_files",
      targetId: data.id,
    });
    return { ok: true };
  });

/** Staff: create a treatment plan / procedure record. */
export const createTreatment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        patient_id: z.string().uuid(),
        doctor_id: z.string().uuid().nullable().optional(),
        appointment_id: z.string().uuid().nullable().optional(),
        title: z.string().trim().min(1).max(160),
        description: z.string().max(2000).nullable().optional(),
        tooth_ref: z.string().max(120).nullable().optional(),
        status: z.enum(["planned", "in_progress", "completed", "cancelled"]).default("planned"),
        cost: z.number().min(0).max(10_000_000).nullable().optional(),
        started_on: z.string().max(20).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("treatments")
      .insert({
        patient_id: data.patient_id,
        doctor_id: data.doctor_id ?? null,
        appointment_id: data.appointment_id ?? null,
        title: data.title,
        description: data.description ?? null,
        tooth_ref: data.tooth_ref ?? null,
        status: data.status,
        cost: data.cost ?? null,
        started_on: data.started_on || null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("treatment_events").insert({
      treatment_id: row.id,
      status: data.status,
      note: "Treatment record created",
      created_by: userId,
    });

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "treatment.created",
      targetTable: "treatments",
      targetId: row.id,
      metadata: { title: data.title, status: data.status },
    });
    return { id: row.id as string };
  });

/** Staff: move a treatment along its timeline. */
export const addTreatmentProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        treatment_id: z.string().uuid(),
        status: z.enum(["planned", "in_progress", "completed", "cancelled"]),
        note: z.string().max(1000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error: upErr } = await supabase
      .from("treatments")
      .update({
        status: data.status,
        ...(data.status === "completed" ? { completed_on: new Date().toISOString().slice(0, 10) } : {}),
      })
      .eq("id", data.treatment_id);
    if (upErr) throw new Error(upErr.message);

    const { error } = await supabase.from("treatment_events").insert({
      treatment_id: data.treatment_id,
      status: data.status,
      note: data.note ?? null,
      created_by: userId,
    });
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "treatment.progress",
      targetTable: "treatments",
      targetId: data.treatment_id,
      metadata: { status: data.status, note: data.note ?? null },
    });
    return { ok: true };
  });
