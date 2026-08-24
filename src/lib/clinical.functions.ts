import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Doctor: create or update a consultation note (chief complaint, exam, diagnosis, plan). */
export const saveClinicalNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().nullable().optional(),
        appointment_id: z.string().uuid(),
        patient_id: z.string().uuid(),
        doctor_id: z.string().uuid(),
        notes: z.string().max(8000).nullable().optional(),
        prescription: z.string().max(8000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let noteId = data.id ?? null;

    if (noteId) {
      const { error } = await supabase
        .from("clinical_notes")
        .update({ notes: data.notes ?? null, prescription: data.prescription ?? null })
        .eq("id", noteId);
      if (error) throw new Error(error.message);
    } else {
      const { data: row, error } = await supabase
        .from("clinical_notes")
        .insert({
          appointment_id: data.appointment_id,
          patient_id: data.patient_id,
          doctor_id: data.doctor_id,
          notes: data.notes ?? null,
          prescription: data.prescription ?? null,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      noteId = row.id as string;
    }

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: data.id ? "clinical_note.updated" : "clinical_note.created",
      targetTable: "clinical_notes",
      targetId: noteId,
    });

    // Let the patient know a new note / prescription is available.
    const { data: patient } = await supabase.from("patients").select("profile_id").eq("id", data.patient_id).maybeSingle();
    if (patient?.profile_id) {
      await supabase.from("notifications").insert({
        user_id: patient.profile_id,
        title: data.prescription ? "New prescription available" : "New clinical note added",
        message: "Your doctor has updated your records. Open My Records to view it.",
        type: "clinical",
        link: "/my-records",
      });
    }

    return { id: noteId as string };
  });

/** Doctor: record a tooth condition on the odontogram. */
export const saveToothRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        patient_id: z.string().uuid(),
        doctor_id: z.string().uuid().nullable().optional(),
        tooth_number: z.number().int().min(1).max(85),
        condition: z.enum([
          "healthy",
          "caries",
          "missing",
          "filling",
          "crown",
          "root_canal",
          "extraction",
          "implant",
          "bridge",
          "other",
        ]),
        surface: z.string().max(40).nullable().optional(),
        note: z.string().max(1000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("tooth_records")
      .insert({
        patient_id: data.patient_id,
        doctor_id: data.doctor_id ?? null,
        tooth_number: data.tooth_number,
        condition: data.condition,
        surface: data.surface ?? null,
        note: data.note ?? null,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "odontogram.marked",
      targetTable: "tooth_records",
      targetId: row.id,
      metadata: { tooth: data.tooth_number, condition: data.condition },
    });
    return { id: row.id as string };
  });

export const deleteToothRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("tooth_records").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
