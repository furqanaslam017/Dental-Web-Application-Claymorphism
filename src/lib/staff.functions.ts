import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// Public: reports whether the one-time super-admin bootstrap is still available.
// Server-side authoritative check — do not trust client for gating.
export const bootstrapAvailable = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "superadmin");
  if (error) throw new Error(error.message);
  // head:true returns null data; use count via a follow-up if needed. Fallback second query for safety.
  const { count } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "superadmin");
  void data;
  return { available: (count ?? 0) === 0 };
});

// One-time bootstrap: if there is no superadmin, promote the current user.
// HARD SERVER GUARD: even if the UI is bypassed, this fn refuses when a superadmin exists.
export const claimSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "superadmin");
    if ((count ?? 0) > 0) throw new Error("Setup already complete. A super administrator already exists.");
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: context.userId, role: "superadmin" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// SuperAdmin/Admin creates a staff account
const createStaffSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  full_name: z.string().min(1),
  role: z.enum(["admin", "doctor", "receptionist"]),
  doctor_id: z.string().uuid().optional(),
});

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => createStaffSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isPriv } = await supabase.rpc("current_user_has_any_role", { _roles: ["superadmin", "admin"] as unknown as never });
    if (!isPriv) throw new Error("Forbidden");
    if (data.role === "admin") {
      const { data: isSuper } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" as unknown as never });
      // only superadmin creates admin
      const { data: isSuperTrue } = await supabase.rpc("has_role", { _user_id: userId, _role: "superadmin" as unknown as never });
      if (!isSuperTrue) throw new Error("Only a super administrator can create administrator accounts.");
      void isSuper;
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: user, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (error || !user.user) throw new Error(error?.message ?? "Could not create user");
    // handle_new_user trigger already inserted a patient role — remove it
    await supabaseAdmin.from("user_roles").delete().eq("user_id", user.user.id).eq("role", "patient");
    await supabaseAdmin.from("patients").delete().eq("profile_id", user.user.id);
    await supabaseAdmin.from("user_roles").insert({ user_id: user.user.id, role: data.role });
    if (data.role === "doctor" && data.doctor_id) {
      await supabaseAdmin.from("doctors").update({ profile_id: user.user.id }).eq("id", data.doctor_id);
    }
    return { id: user.user.id };
  });

/** Returns a signed Cloudinary upload ticket for hero slide images. */
export const signHeroUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data: isPriv } = await supabase.rpc("current_user_has_any_role", { _roles: ["superadmin", "admin"] as unknown as never });
    if (!isPriv) throw new Error("Forbidden");

    const { cloudinaryConfig, signUploadParams } = await import("./cloudinary.server");
    const cfg = cloudinaryConfig();
    if (!cfg) throw new Error("File uploads are not configured for this clinic yet");

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "verdant-dental/hero-slides";
    const signature = await signUploadParams({ folder, timestamp: String(timestamp) }, cfg.apiSecret);

    return { cloudName: cfg.cloudName, apiKey: cfg.apiKey, timestamp, folder, signature };
  });
