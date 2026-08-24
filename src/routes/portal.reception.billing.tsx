import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { setInvoiceStatus } from "@/lib/billing.functions";
import { clinic } from "@/lib/site-data";
import { format } from "date-fns";
import { Receipt, Check, Printer, MessageCircle, Undo2, Search } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/reception/billing")({
  head: () => ({
    meta: [
      { title: "Billing & Invoices — Verdant Dental Reception" },
      { name: "description", content: "Create, settle, refund and print patient invoices from the front desk." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BillingPage,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Invoice = any;
type Tab = "all" | "unpaid" | "paid" | "refunded";

const money = (n: number) => `Rs ${Number(n ?? 0).toLocaleString()}`;

function BillingPage() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  const statusFn = useServerFn(setInvoiceStatus);
  const [rows, setRows] = useState<Invoice[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("invoices")
      .select("id, amount, status, payment_method, notes, created_at, patients(profiles(full_name, phone))")
      .order("created_at", { ascending: false })
      .limit(200);
    setRows(data ?? []);
  }, []);

  useEffect(() => { if (guard.ok) load(); }, [guard.ok, load]);
  useRealtimeTable("invoices", () => load(), { enabled: guard.ok });

  if (!guard.ok) return null;

  const s = q.trim().toLowerCase();
  const filtered = rows.filter((r) => {
    if (tab !== "all" && r.status !== tab) return false;
    if (!s) return true;
    return (r.patients?.profiles?.full_name ?? "").toLowerCase().includes(s) || (r.notes ?? "").toLowerCase().includes(s);
  });

  const total = filtered.reduce((sum, r) => sum + Number(r.amount ?? 0), 0);
  const outstanding = rows.filter((r) => r.status === "unpaid").reduce((sum, r) => sum + Number(r.amount ?? 0), 0);

  const change = async (id: string, status: "paid" | "unpaid" | "refunded", method?: string) => {
    try {
      await statusFn({ data: { id, status, payment_method: method ?? null } });
      toast.success(`Invoice marked ${status}`);
    } catch (e) { toast.error((e as Error).message); }
  };

  const print = (inv: Invoice) => {
    const w = window.open("", "_blank");
    if (!w) { toast.error("Allow pop-ups to print"); return; }
    w.document.write(invoiceHtml(inv));
    w.document.close();
  };

  const whatsapp = (inv: Invoice) => {
    const phone = (inv.patients?.profiles?.phone ?? "").replace(/\D/g, "");
    if (!phone) return null;
    const name = (inv.patients?.profiles?.full_name ?? "there").split(" ")[0];
    const text = `Hi ${name}, your Verdant Dental invoice: ${money(inv.amount)} — ${String(inv.status).toUpperCase()}${inv.notes ? ` (${inv.notes})` : ""}. Thank you!`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  return (
    <PortalShell title="Billing & Invoices">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl clay-teal p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Shown total</div>
          <div className="mt-2 font-display text-3xl font-semibold">{money(total)}</div>
        </div>
        <div className="rounded-3xl clay p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Outstanding</div>
          <div className="mt-2 font-display text-3xl font-semibold">{money(outstanding)}</div>
        </div>
        <div className="rounded-3xl clay-mint p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Invoices</div>
          <div className="mt-2 font-display text-3xl font-semibold">{rows.length}</div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(["all", "unpaid", "paid", "refunded"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${tab === t ? "clay-teal" : "clay-sm text-foreground/70"}`}>
            {t === "unpaid" ? "Pending payments" : t}
          </button>
        ))}
        <span className="ml-auto flex min-w-[220px] flex-1 items-center gap-2 rounded-2xl clay-sm px-3 py-2">
          <Search className="h-4 w-4 text-primary" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patient or note…" className="flex-1 bg-transparent text-sm outline-none" />
        </span>
      </div>

      <div className="mt-4 space-y-2">
        {filtered.length === 0 && <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">No invoices here yet.</div>}
        {filtered.map((inv) => (
          <div key={inv.id} className="flex flex-wrap items-center gap-3 rounded-2xl soft-card px-4 py-3 text-sm">
            <Receipt className="h-4 w-4 text-primary" />
            <span className="font-display font-semibold">{money(inv.amount)}</span>
            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${inv.status === "paid" ? "clay-mint" : inv.status === "refunded" ? "bg-rose-100 text-rose-700" : "clay-sm text-foreground/70"}`}>{inv.status}</span>
            <span className="text-foreground/70">{inv.patients?.profiles?.full_name ?? "Patient"}{inv.notes ? ` • ${inv.notes}` : ""}</span>
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {inv.status !== "paid" && (
                <button onClick={() => change(inv.id, "paid", "cash")} className="inline-flex items-center gap-1 rounded-2xl clay-teal px-3 py-1.5 text-xs font-semibold">
                  <Check className="h-3 w-3" /> Receive payment
                </button>
              )}
              {inv.status === "paid" && (
                <button onClick={() => change(inv.id, "refunded")} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-1.5 text-xs font-semibold text-rose-700">
                  <Undo2 className="h-3 w-3" /> Refund
                </button>
              )}
              <button onClick={() => print(inv)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-1.5 text-xs font-semibold">
                <Printer className="h-3 w-3" /> Print
              </button>
              {whatsapp(inv) && (
                <a href={whatsapp(inv)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-1.5 text-xs font-semibold text-primary">
                  <MessageCircle className="h-3 w-3" /> Send
                </a>
              )}
              <span className="text-xs text-muted-foreground">{format(new Date(inv.created_at), "MMM d, HH:mm")}</span>
            </span>
          </div>
        ))}
      </div>
    </PortalShell>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function invoiceHtml(inv: any) {
  const esc = (v: string) => String(v ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Invoice</title><style>
body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f2e2b;padding:36px}
.head{display:flex;justify-content:space-between;border-bottom:2px solid #0f9488;padding-bottom:14px}
.brand{font-size:22px;font-weight:800;color:#0f9488}
.muted{color:#4b6360;font-size:12px;line-height:1.6}
table{width:100%;border-collapse:collapse;margin-top:24px;font-size:14px}
td,th{padding:10px 8px;border-bottom:1px solid #d7efec;text-align:left}
.total{margin-top:18px;text-align:right;font-size:18px;font-weight:800}
.badge{display:inline-block;padding:4px 12px;border-radius:999px;background:#e6f7f4;color:#0f9488;font-size:12px;font-weight:700;text-transform:uppercase}
</style></head><body>
<div class="head"><div><div class="brand">Verdant Dental</div><div class="muted">${esc(clinic.address)}<br/>${esc(clinic.phone)}</div></div>
<div class="muted" style="text-align:right">Invoice<br/><strong>${esc(String(inv.id).slice(0, 8))}</strong><br/>${esc(new Date(inv.created_at).toLocaleString())}</div></div>
<table><tr><th>Patient</th><td>${esc(inv.patients?.profiles?.full_name ?? "Patient")}</td></tr>
<tr><th>Description</th><td>${esc(inv.notes ?? "Dental services")}</td></tr>
<tr><th>Payment method</th><td>${esc(inv.payment_method ?? "—")}</td></tr>
<tr><th>Status</th><td><span class="badge">${esc(inv.status)}</span></td></tr></table>
<div class="total">Total: Rs ${Number(inv.amount ?? 0).toLocaleString()}</div>
<script>window.onload=function(){window.print()}<\/script></body></html>`;
}
