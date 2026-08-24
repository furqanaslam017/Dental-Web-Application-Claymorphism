import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/site/PasswordInput";

export const Route = createFileRoute("/portal/register")({
  head: () => ({ meta: [{ title: "Create account — Verdant Dental" }] }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: `${window.location.origin}/portal/login`,
        data: { full_name: fullName, phone },
      },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Account created — check your email to confirm.");
    navigate({ to: "/portal/login" });
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-hero)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 font-display text-xl font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-2xl clay-teal"><Sparkles className="h-4 w-4" /></span>
          Verdant Dental
        </Link>
        <div className="rounded-3xl clay p-8">
          <h1 className="font-display text-2xl font-semibold">Create your patient account</h1>
          <p className="mt-1 text-sm text-muted-foreground">Book, reschedule and view your visits any time.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Input label="Full name" value={fullName} onChange={setFullName} required />
            <Input label="Email" type="email" value={email} onChange={setEmail} required />
            <Input label="Phone" value={phone} onChange={setPhone} />
            <PasswordInput value={password} onChange={setPassword} required minLength={6} autoComplete="new-password" />
            <button disabled={busy} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl clay-teal px-6 py-3 text-sm font-semibold lift lift-hover disabled:opacity-60">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Create account
            </button>
          </form>
          <div className="mt-6 text-center text-sm">
            Already have an account? <Link to="/portal/login" className="text-primary hover:underline">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function Input({ label, type = "text", value, onChange, required }: { label: string; type?: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <div>
      <label className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</label>
      <input type={type} required={required} value={value} onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40" />
    </div>
  );
}
