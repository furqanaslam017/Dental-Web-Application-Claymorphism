/** Printable prescription sheet — opens a print-ready window (save as PDF). */

export type PrescriptionDoc = {
  patientName: string;
  doctorName: string;
  date: string;
  serviceTitle?: string | null;
  notes?: string | null;
  prescription?: string | null;
  clinicName?: string;
  clinicAddress?: string;
  clinicPhone?: string;
};

const esc = (v: string) =>
  v.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!).replace(/\r?\n/g, "<br/>");

export function prescriptionHtml(d: PrescriptionDoc) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Prescription — ${esc(d.patientName)}</title>
<style>
*{box-sizing:border-box}
body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f2e2b;padding:36px;margin:0}
.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f9488;padding-bottom:14px}
.brand{font-size:22px;font-weight:800;color:#0f9488;letter-spacing:-.02em}
.muted{color:#4b6360;font-size:12px;line-height:1.6}
.grid{display:flex;gap:24px;margin:20px 0 8px;font-size:13px}
.grid div{flex:1}
.label{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#0f9488;font-weight:700}
.rx{margin-top:22px;border:1px solid #d7efec;border-radius:14px;padding:18px;background:#f6fbfa}
.rx h2{margin:0 0 10px;font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:#0f9488}
.body{font-size:14px;line-height:1.7;white-space:pre-wrap}
.sign{margin-top:48px;text-align:right;font-size:12px;color:#4b6360}
.sign span{display:block;border-top:1px solid #0f2e2b;padding-top:6px;width:220px;margin-left:auto}
</style></head><body>
<div class="head">
  <div>
    <div class="brand">${esc(d.clinicName ?? "Verdant Dental")}</div>
    <div class="muted">${esc(d.clinicAddress ?? "")}<br/>${esc(d.clinicPhone ?? "")}</div>
  </div>
  <div class="muted" style="text-align:right"><div class="label">Date</div>${esc(d.date)}</div>
</div>
<div class="grid">
  <div><div class="label">Patient</div>${esc(d.patientName)}</div>
  <div><div class="label">Doctor</div>${esc(d.doctorName)}</div>
  <div><div class="label">Treatment</div>${esc(d.serviceTitle ?? "Consultation")}</div>
</div>
<div class="rx"><h2>Rx — Prescription</h2><div class="body">${esc(d.prescription || "No medication prescribed.")}</div></div>
${d.notes ? `<div class="rx" style="background:#fff"><h2>Clinical notes</h2><div class="body">${esc(d.notes)}</div></div>` : ""}
<div class="sign"><span>Signature</span></div>
<script>window.onload=function(){window.print()}<\/script></body></html>`;
}

export function printPrescription(d: PrescriptionDoc) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(prescriptionHtml(d));
  w.document.close();
  return true;
}
