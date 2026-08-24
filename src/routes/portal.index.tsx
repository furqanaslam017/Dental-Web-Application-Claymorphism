import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth, dashboardPathFor } from "@/lib/auth";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/portal/")({
  head: () => ({ meta: [{ title: "Portal — Verdant Dental" }] }),
  component: PortalIndex,
});

function PortalIndex() {
  const { user, primaryRole, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/portal/login", replace: true });
    else navigate({ to: dashboardPathFor(primaryRole), replace: true });
  }, [user, primaryRole, loading, navigate]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--gradient-hero)]">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}
