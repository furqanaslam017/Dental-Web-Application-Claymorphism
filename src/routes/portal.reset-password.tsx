import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/site/PasswordInput";

export const Route = createFileRoute("/portal/reset-password")({
  head: () => ({ meta: [{ title: "Reset password — Verdant Dental" }] }),
  component: ResetPage,
});

function ResetPage() {
  const [mode, setMode] = useState<"request" | "update">("request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) {
      setMode("update");
    }
  }, []);

  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/portal/reset-password`,
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Check your email for a reset link.");
  };

  const update = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Password updated — please sign in.");
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-hero)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 font-display text-xl font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-2xl clay-teal"><Sparkles className="h-4 w-4" /></span>
          Verdant Dental
        </Link>
        <div className="rounded-3xl clay p-8">
          <h1 className="font-display text-2xl font-semibold">
            {mode === "request" ? "Reset your password" : "Set a new password"}
          </h1>
          <form onSubmit={mode === "request" ? request : update} className="mt-6 space-y-4">
            {mode === "request" ? (
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Email</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40" />
              </div>
            ) : (
              <PasswordInput label="New password" value={password} onChange={setPassword} required minLength={6} autoComplete="new-password" />
            )}
            <button disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-2xl clay-teal px-6 py-3 text-sm font-semibold lift lift-hover disabled:opacity-60">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "request" ? "Send reset link" : "Update password"}
            </button>
          </form>
          <div className="mt-6 text-center text-sm">
            <Link to="/portal/login" className="text-primary hover:underline">Back to sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
