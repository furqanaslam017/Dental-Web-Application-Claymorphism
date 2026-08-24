import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Append an entry to the activity/audit log.
 * Never throws — auditing must not break the action it records.
 */
export async function logActivity(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  entry: {
    actorId: string;
    action: string;
    targetTable?: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  try {
    let actorRole: string | null = null;
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", entry.actorId);
    const order = ["superadmin", "admin", "doctor", "receptionist", "patient"];
    const list = ((roles as { role: string }[]) ?? []).map((r) => r.role);
    actorRole = order.find((r) => list.includes(r)) ?? list[0] ?? null;

    await supabase.from("activity_logs").insert({
      actor_id: entry.actorId,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      actor_role: actorRole as any,
      action: entry.action,
      target_table: entry.targetTable ?? null,
      target_id: entry.targetId ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      metadata: (entry.metadata ?? {}) as any,
    });
  } catch (e) {
    console.error("[audit] failed to write log:", (e as Error).message);
  }
}
