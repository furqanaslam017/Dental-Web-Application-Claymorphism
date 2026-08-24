import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, dashboardPathFor } from "@/lib/auth";
import { Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/site/PasswordInput";

export const Route = createFileRoute("/portal/login")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  head: () => ({ meta: [{ title: "Sign in — Verdant Dental Portal" }] }),
  component: LoginPage,
});

function LoginPage() {
  const { user, primaryRole, loading } = useAuth();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      navigate({ to: redirect || dashboardPathFor(primaryRole), replace: true });
    }
  }, [user, loading, primaryRole, redirect, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Welcome back!");
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-hero)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 font-display text-xl font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-2xl clay-teal"><Sparkles className="h-4 w-4" /></span>
          Verdant Dental
        </Link>
        <div className="rounded-3xl clay p-8">
          <h1 className="font-display text-2xl font-semibold">Welcome back</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to your Verdant portal.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40" />
            </div>
            <PasswordInput value={password} onChange={setPassword} required autoComplete="current-password" />
            <button disabled={busy} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl clay-teal px-6 py-3 text-sm font-semibold lift lift-hover disabled:opacity-60">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
            </button>
          </form>
          <div className="mt-6 flex items-center justify-between text-sm">
            <Link to="/portal/reset-password" className="text-primary hover:underline">Forgot password?</Link>
            <Link to="/portal/register" className="text-primary hover:underline">Create account</Link>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Staff accounts are created by administrators. Patients can self-register.
        </p>
      </div>
    </div>
  );
}
