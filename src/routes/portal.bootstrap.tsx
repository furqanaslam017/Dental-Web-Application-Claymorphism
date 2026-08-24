import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { bootstrapAvailable, claimSuperAdmin } from "@/lib/staff.functions";
import { useAuth } from "@/lib/auth";
import { Shield, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/bootstrap")({
  head: () => ({ meta: [{ title: "Bootstrap — Verdant Dental" }] }),
  // Server-authoritative gate: if a superadmin already exists, block the route entirely.
  beforeLoad: async () => {
    const { available } = await bootstrapAvailable();
    if (!available) {
      throw redirect({
        to: "/portal/login",
        search: { msg: "Setup already complete. Contact your SuperAdmin for access." } as never,
      });
    }
  },
  component: BootstrapPage,
});

function BootstrapPage() {
  const { user, refresh } = useAuth();
  const claim = useServerFn(claimSuperAdmin);
  const check = useServerFn(bootstrapAvailable);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  // Re-check on mount in case another tab claimed it between beforeLoad and render.
  useEffect(() => {
    check().then((r) => {
      if (!r.available) navigate({ to: "/portal/login" });
    });
  }, []);

  const doClaim = async () => {
    setBusy(true);
    try {
      await claim();
      await refresh();
      toast.success("You are now the super administrator.");
      navigate({ to: "/portal/super-admin" });
    } catch (e) {
      toast.error((e as Error).message);
      // If claim failed because someone else got there first, kick out.
      const r = await check();
      if (!r.available) navigate({ to: "/portal/login" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-hero)] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl clay p-8">
        <div className="grid h-12 w-12 place-items-center rounded-2xl clay-teal"><Shield className="h-5 w-5" /></div>
        <h1 className="mt-4 font-display text-2xl font-semibold">Claim Super Administrator</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          One-time setup: promotes your account to Super Administrator. Once claimed, this page is permanently locked.
        </p>
        {!user ? (
          <div className="mt-6 space-y-2">
            <Link to="/portal/register" className="block rounded-2xl clay-teal px-5 py-3 text-center text-sm font-semibold">Create your account first</Link>
            <Link to="/portal/login" className="block rounded-2xl clay-sm px-5 py-3 text-center text-sm font-semibold">Sign in</Link>
          </div>
        ) : (
          <button onClick={doClaim} disabled={busy} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl clay-teal px-5 py-3 text-sm font-semibold lift lift-hover disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Claim Super Admin ({user.email})
          </button>
        )}
      </div>
    </div>
  );
}
