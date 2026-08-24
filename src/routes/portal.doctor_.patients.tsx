import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { DoctorPatientPicker } from "@/components/portal/DoctorPatientPicker";
import { useDoctorContext, type DoctorPatient } from "@/hooks/use-doctor";
import { HeartPulse, Phone, CalendarDays } from "lucide-react";

export const Route = createFileRoute("/portal/doctor_/patients")({
  head: () => ({
    meta: [
      { title: "My Patients — Verdant Dental Doctor Portal" },
      { name: "description", content: "Search the patients you treat, view their profile, previous visits and upcoming appointments." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "My Patients — Verdant Dental" },
      { property: "og:description", content: "Doctor view of assigned patients and visit history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DoctorPatients,
});

type Visit = { id: string; appointment_date: string; time_slot: string; status: string; services: { title: string } | null };

function DoctorPatients() {
  const guard = usePortalGuard(["doctor", "admin", "superadmin"]);
  const { patients, loading } = useDoctorContext();
  const [selected, setSelected] = useState<DoctorPatient | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    if (!selected) return;
    (async () => {
      const { data } = await supabase
        .from("appointments")
        .select("id, appointment_date, time_slot, status, services(title)")
        .eq("patient_id", selected.id)
        .order("appointment_date", { ascending: false })
        .limit(30);
      setVisits((data ?? []) as unknown as Visit[]);
      const { data: p } = await supabase
        .from("patients")
        .select("blood_group, allergies, chronic_conditions, current_medications, date_of_birth, profiles(email, phone)")
        .eq("id", selected.id)
        .maybeSingle();
      setDetail(p);
    })();
  }, [selected]);

  if (!guard.ok) return null;

  const today = new Date().toISOString().slice(0, 10);

  return (
    <PortalShell title="My Patients">
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <DoctorPatientPicker patients={patients} selectedId={selected?.id ?? null} onSelect={setSelected} />

        {!selected ? (
          <div className="rounded-3xl clay-sm p-12 text-center">
            <HeartPulse className="mx-auto h-8 w-8 text-primary" />
            <div className="mt-3 font-display font-semibold">{loading ? "Loading patients…" : "Select a patient"}</div>
            <div className="text-sm text-muted-foreground">Their profile, visit history and upcoming appointment appear here.</div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl clay p-6">
              <div className="font-display text-2xl font-semibold">{selected.name}</div>
              <div className="mt-1 flex flex-wrap gap-4 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Phone className="h-4 w-4" /> {detail?.profiles?.phone ?? selected.phone ?? "—"}</span>
                <span>{detail?.profiles?.email ?? "—"}</span>
                {detail?.date_of_birth && <span>DOB {detail.date_of_birth}</span>}
                {detail?.blood_group && <span>Blood group {detail.blood_group}</span>}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Mini label="Allergies" value={detail?.allergies} />
                <Mini label="Chronic conditions" value={detail?.chronic_conditions} />
                <Mini label="Medications" value={detail?.current_medications} />
              </div>
            </div>

            <div className="rounded-3xl soft-card p-6">
              <div className="mb-3 flex items-center gap-2 font-display font-semibold">
                <CalendarDays className="h-4 w-4 text-primary" /> Visits
              </div>
              <div className="space-y-2">
                {visits.length === 0 && <div className="text-sm text-muted-foreground">No visits recorded.</div>}
                {visits.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm p-3 text-sm">
                    <span className="font-semibold">{v.appointment_date}</span>
                    <span className="text-muted-foreground">{v.time_slot}</span>
                    <span className="flex-1">{v.services?.title ?? "Consultation"}</span>
                    <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold capitalize text-primary">
                      {v.appointment_date > today ? "upcoming" : v.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}

function Mini({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-2xl clay-sm p-3">
      <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/45">{label}</div>
      <div className="mt-1 text-sm">{value?.trim() || "Not recorded"}</div>
    </div>
  );
}
