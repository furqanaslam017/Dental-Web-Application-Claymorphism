import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { createInvoice, setInvoiceStatus } from "@/lib/billing.functions";
import { clinic } from "@/lib/site-data";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Search, Plus, Minus, Trash2, X, Printer, Check, User,
  ShoppingBag, CreditCard, Banknote, Wallet, Landmark,
  Loader2, ReceiptText, Stethoscope,
} from "lucide-react";

export const Route = createFileRoute("/portal/reception/pos")({
  head: () => ({
    meta: [
      { title: "Point of Sale — Verdant Dental" },
      { name: "description", content: "Create invoices and print thermal receipts." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: POSPage,
});

type Service = {
  id: string;
  title: string;
  short_description: string | null;
  price_min: number | null;
  price_max: number | null;
  icon: string | null;
  is_active: boolean;
};

type Patient = {
  id: string;
  profiles: { full_name: string; phone: string | null } | null;
};

type CartItem = {
  key: string;
  label: string;
  qty: number;
  unitPrice: number;
  isService: boolean;
};

const PAYMENT_METHODS = [
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "card", label: "Card", icon: CreditCard },
  { id: "bank", label: "Bank", icon: Landmark },
  { id: "insurance", label: "Insurance", icon: Wallet },
];

function POSPage() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  const createInvoiceFn = useServerFn(createInvoice);
  const statusFn = useServerFn(setInvoiceStatus);

  const [services, setServices] = useState<Service[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientQ, setPatientQ] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customLabel, setCustomLabel] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [discount, setDiscount] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastInvoice, setLastInvoice] = useState<{ id: string; amount: number; patientName: string; notes: string; method: string; status: string; createdAt: string } | null>(null);

  const load = useCallback(async () => {
    const [svc, pat] = await Promise.all([
      supabase.from("services").select("id, title, short_description, price_min, price_max, icon, is_active").eq("is_active", true).order("sort_order"),
      supabase.from("patients").select("id, profiles(full_name, phone)").order("created_at", { ascending: false }).limit(200),
    ]);
    setServices((svc.data as Service[]) ?? []);
    setPatients((pat.data as Patient[]) ?? []);
  }, []);

  useEffect(() => {
    if (guard.ok) void load();
  }, [guard.ok, load]);

  if (!guard.ok) return null;

  const filteredPatients = patients.filter((p) => {
    if (!patientQ.trim()) return true;
    const q = patientQ.toLowerCase();
    return (p.profiles?.full_name ?? "").toLowerCase().includes(q) || (p.profiles?.phone ?? "").toLowerCase().includes(q);
  });

  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.unitPrice * i.qty, 0), [cart]);
  const discountNum = parseFloat(discount) || 0;
  const total = Math.max(0, subtotal - discountNum);

  const addToCart = (s: Service) => {
    const price = s.price_min ?? 0;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === s.id);
      if (existing) return prev.map((i) => (i.key === s.id ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { key: s.id, label: s.title, qty: 1, unitPrice: price, isService: true }];
    });
  };

  const addCustomItem = () => {
    const label = customLabel.trim();
    const price = parseFloat(customPrice);
    if (!label) return toast.error("Enter a description");
    if (isNaN(price) || price < 0) return toast.error("Enter a valid price");
    const key = `custom-${Date.now()}`;
    setCart((prev) => [...prev, { key, label, qty: 1, unitPrice: price, isService: false }]);
    setCustomLabel("");
    setCustomPrice("");
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, qty: Math.max(0, i.qty + delta) } : i))
        .filter((i) => i.qty > 0),
    );
  };

  const removeItem = (key: string) => setCart((prev) => prev.filter((i) => i.key !== key));

  const clearCart = () => {
    setCart([]);
    setDiscount("");
  };

  const checkout = async (status: "paid" | "unpaid") => {
    if (!selectedPatient) return toast.error("Select a patient first");
    if (cart.length === 0) return toast.error("Cart is empty");
    if (total <= 0) return toast.error("Total must be greater than zero");

    setSaving(true);
    try {
      const notes = cart.map((i) => `${i.label} x${i.qty}`).join(", ");
      const { id } = await createInvoiceFn({
        data: {
          patient_id: selectedPatient.id,
          appointment_id: null,
          amount: total,
          status,
          payment_method: status === "paid" ? paymentMethod : null,
          notes: `${notes}${discountNum > 0 ? ` | Discount: Rs ${discountNum}` : ""}`,
        },
      });

      setLastInvoice({
        id,
        amount: total,
        patientName: selectedPatient.profiles?.full_name ?? "Patient",
        notes,
        method: status === "paid" ? paymentMethod : "—",
        status,
        createdAt: new Date().toISOString(),
      });

      toast.success(status === "paid" ? "Payment received & receipt ready" : "Invoice created");
      clearCart();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const printThermal = (inv: typeof lastInvoice) => {
    if (!inv) return;
    const w = window.open("", "_blank", "width=400,height=600");
    if (!w) { toast.error("Allow pop-ups to print"); return; }
    w.document.write(thermalReceiptHtml(inv));
    w.document.close();
  };

  return (
    <PortalShell title="Point of Sale">
      <div className="grid gap-4 lg:grid-cols-[1fr_400px]">
        {/* Left: Services + Patient */}
        <div className="space-y-4">
          {/* Patient selector */}
          <section className="rounded-3xl clay p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-semibold">Patient</h2>
            </div>
            {selectedPatient ? (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl clay-teal px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{selectedPatient.profiles?.full_name ?? "Unknown"}</div>
                  <div className="text-xs text-muted-foreground">{selectedPatient.profiles?.phone ?? "No phone"}</div>
                </div>
                <button onClick={() => setSelectedPatient(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full clay-sm">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="mt-3">
                <div className="flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5">
                  <Search className="h-4 w-4 shrink-0 text-primary" />
                  <input
                    value={patientQ}
                    onChange={(e) => setPatientQ(e.target.value)}
                    placeholder="Search by name or phone…"
                    className="flex-1 bg-transparent text-sm outline-none"
                  />
                </div>
                <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                  {filteredPatients.slice(0, 8).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedPatient(p); setPatientQ(""); }}
                      className="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-sm transition hover:bg-white/60"
                    >
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full clay-sm text-xs font-semibold text-primary">
                        {(p.profiles?.full_name ?? "?").charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{p.profiles?.full_name ?? "Unknown"}</div>
                        <div className="text-xs text-muted-foreground">{p.profiles?.phone ?? "No phone"}</div>
                      </div>
                    </button>
                  ))}
                  {filteredPatients.length === 0 && (
                    <div className="px-4 py-3 text-sm text-muted-foreground">No patients found.</div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Services grid */}
          <section className="rounded-3xl clay p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-semibold">Services</h2>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {services.map((s) => (
                <button
                  key={s.id}
                  onClick={() => addToCart(s)}
                  className="flex flex-col items-center gap-2 rounded-2xl clay-sm p-3 text-center transition hover:clay-teal"
                >
                  <div className="grid h-10 w-10 place-items-center rounded-xl clay-sm text-primary">
                    <ServiceIcon name={s.icon ?? "Sparkles"} className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-semibold leading-tight">{s.title}</div>
                  <div className="text-[11px] font-semibold text-primary">
                    Rs {s.price_min ?? 0}{s.price_max ? ` – ${s.price_max}` : "+"}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Custom item */}
          <section className="rounded-3xl clay p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-semibold">Custom item</h2>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Description (e.g. X-Ray)"
                className="flex-1 rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
              />
              <input
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value)}
                type="number"
                min="0"
                placeholder="Rs"
                className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none sm:w-28"
              />
              <button
                onClick={addCustomItem}
                className="rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover"
              >
                Add
              </button>
            </div>
          </section>
        </div>

        {/* Right: Cart + Checkout */}
        <div className="space-y-4">
          <section className="rounded-3xl clay p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-primary" />
                <h2 className="font-display text-sm font-semibold">Cart ({cart.length})</h2>
              </div>
              {cart.length > 0 && (
                <button onClick={clearCart} className="text-xs font-semibold text-rose-600">
                  Clear all
                </button>
              )}
            </div>

            {/* Cart items */}
            <div className="mt-3 space-y-2">
              {cart.length === 0 && (
                <div className="rounded-2xl clay-sm p-6 text-center text-sm text-muted-foreground">
                  Cart is empty. Tap a service or add a custom item.
                </div>
              )}
              {cart.map((item) => (
                <div key={item.key} className="flex items-center gap-2 rounded-2xl clay-sm px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{item.label}</div>
                    <div className="text-xs text-muted-foreground">Rs {item.unitPrice.toLocaleString()} each</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => updateQty(item.key, -1)} className="grid h-7 w-7 place-items-center rounded-lg clay-sm">
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold">{item.qty}</span>
                    <button onClick={() => updateQty(item.key, 1)} className="grid h-7 w-7 place-items-center rounded-lg clay-sm">
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="w-20 text-right text-sm font-semibold">
                    Rs {(item.unitPrice * item.qty).toLocaleString()}
                  </div>
                  <button onClick={() => removeItem(item.key)} className="grid h-7 w-7 place-items-center rounded-lg bg-rose-50 text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Totals */}
            {cart.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-border/40 pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-semibold">Rs {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">Rs</span>
                    <input
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      type="number"
                      min="0"
                      placeholder="0"
                      className="w-20 rounded-lg clay-sm px-2 py-1 text-right text-sm outline-none"
                    />
                  </div>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-2">
                  <span className="font-display font-semibold">Total</span>
                  <span className="font-display text-xl font-bold text-primary">Rs {total.toLocaleString()}</span>
                </div>
              </div>
            )}

            {/* Payment method */}
            {cart.length > 0 && (
              <div className="mt-4">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-foreground/60">Payment method</div>
                <div className="grid grid-cols-4 gap-2">
                  {PAYMENT_METHODS.map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setPaymentMethod(m.id)}
                        className={`flex flex-col items-center gap-1 rounded-2xl p-2.5 transition ${paymentMethod === m.id ? "clay-teal ring-2 ring-primary" : "clay-sm"}`}
                      >
                        <Icon className="h-4 w-4 text-primary" />
                        <span className="text-[10px] font-semibold">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Checkout buttons */}
            {cart.length > 0 && (
              <div className="mt-4 flex flex-col gap-2">
                <button
                  disabled={saving || !selectedPatient}
                  onClick={() => checkout("paid")}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl clay-teal px-5 py-3 text-sm font-bold lift lift-hover disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Receive Rs {total.toLocaleString()}
                </button>
                <button
                  disabled={saving || !selectedPatient}
                  onClick={() => checkout("unpaid")}
                  className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-muted-foreground disabled:opacity-50"
                >
                  Save as unpaid invoice
                </button>
                {!selectedPatient && (
                  <div className="text-center text-xs text-rose-600">Select a patient to checkout</div>
                )}
              </div>
            )}
          </section>

          {/* Last receipt */}
          {lastInvoice && (
            <section className="rounded-3xl clay-mint p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-primary" />
                <h2 className="font-display text-sm font-semibold">Last receipt</h2>
              </div>
              <div className="mt-3 rounded-2xl bg-white/60 p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Invoice</span>
                  <span className="font-mono font-semibold">#{lastInvoice.id.slice(0, 8).toUpperCase()}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-muted-foreground">Patient</span>
                  <span className="font-semibold">{lastInvoice.patientName}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-bold text-primary">Rs {lastInvoice.amount.toLocaleString()}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-muted-foreground">Method</span>
                  <span className="font-semibold capitalize">{lastInvoice.method}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <span className={`font-semibold capitalize ${lastInvoice.status === "paid" ? "text-teal-700" : "text-amber-600"}`}>{lastInvoice.status}</span>
                </div>
              </div>
              <button
                onClick={() => printThermal(lastInvoice)}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-2xl clay-teal px-5 py-3 text-sm font-bold lift lift-hover"
              >
                <Printer className="h-4 w-4" /> Print thermal receipt
              </button>
            </section>
          )}
        </div>
      </div>
    </PortalShell>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function thermalReceiptHtml(inv: any) {
  const esc = (v: string) => String(v ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  const items: { label: string; qty: number }[] = (inv.notes ?? "").split(", ").filter(Boolean).map((s: string) => {
    const m = s.match(/^(.+?)\s+x(\d+)$/);
    return m ? { label: m[1], qty: parseInt(m[2], 10) } : { label: s, qty: 1 };
  });
  const now = new Date(inv.createdAt);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt #${esc(String(inv.id).slice(0, 8))}</title>
<style>
  @media print {
    @page { margin: 0; size: 80mm auto; }
    body { width: 80mm; }
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: "Courier New", monospace; width: 80mm; padding: 4mm; color: #000; font-size: 12px; line-height: 1.5; }
  .center { text-align: center; }
  .brand { font-size: 18px; font-weight: bold; }
  .addr { font-size: 10px; line-height: 1.4; }
  .divider { border-top: 1px dashed #000; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; }
  .item-row { display: flex; justify-content: space-between; font-size: 11px; }
  .item-qty { font-size: 10px; color: #333; }
  .total { font-size: 16px; font-weight: bold; border-top: 2px solid #000; padding-top: 4px; margin-top: 4px; }
  .label { font-size: 10px; color: #555; }
  .val { font-weight: bold; }
  .thank { font-size: 11px; margin-top: 8px; }
  .barcode { font-family: "Libre Barcode 39", monospace; font-size: 28px; letter-spacing: 2px; margin-top: 6px; }
</style></head><body>
  <div class="center">
    <div class="brand">${esc(clinic.name)}</div>
    <div class="addr">${esc(clinic.address)}</div>
    <div class="addr">Tel: ${esc(clinic.phone)}</div>
  </div>
  <div class="divider"></div>
  <div class="row"><span class="label">Receipt #</span><span class="val">${esc(String(inv.id).slice(0, 8).toUpperCase())}</span></div>
  <div class="row"><span class="label">Date</span><span class="val">${esc(format(now, "MMM d, yyyy HH:mm"))}</span></div>
  <div class="row"><span class="label">Patient</span><span class="val">${esc(inv.patientName)}</span></div>
  <div class="divider"></div>
  ${items.map((i: { label: string; qty: number }) => `
  <div class="item-row">
    <span>${esc(i.label)}</span>
    <span>Rs ${esc(String(Number(inv.amount).toLocaleString()))}</span>
  </div>
  <div class="item-qty">Qty: ${i.qty}</div>
  `).join("")}
  <div class="divider"></div>
  <div class="row"><span class="label">Payment</span><span class="val">${esc(inv.method)}</span></div>
  <div class="row"><span class="label">Status</span><span class="val">${esc(String(inv.status).toUpperCase())}</span></div>
  <div class="divider"></div>
  <div class="row total"><span>TOTAL</span><span>Rs ${esc(String(Number(inv.amount).toLocaleString()))}</span></div>
  <div class="divider"></div>
  <div class="center thank">Thank you for your visit!</div>
  <div class="center addr">${esc(clinic.tagline)}</div>
  <div class="center barcode">*${esc(String(inv.id).slice(0, 8).toUpperCase())}*</div>
  <script>window.onload=function(){window.print()}</scr` + `ipt>
</body></html>`;
}
