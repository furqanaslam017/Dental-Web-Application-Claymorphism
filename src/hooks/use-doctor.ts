import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type DoctorPatient = {
  id: string;
  name: string;
  phone: string | null;
  lastVisit: string | null;
  nextVisit: string | null;
  visits: number;
};

/** Resolves the signed-in doctor's row plus the patients they have treated / are scheduled with. */
export function useDoctorContext() {
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [doctorName, setDoctorName] = useState<string>("Doctor");
  const [patients, setPatients] = useState<DoctorPatient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) {
        if (alive) setLoading(false);
        return;
      }
      const { data: doc } = await supabase
        .from("doctors")
        .select("id, name")
        .eq("profile_id", u.user.id)
        .maybeSingle();
      if (!alive) return;
      setDoctorId(doc?.id ?? null);
      if (doc?.name) setDoctorName(doc.name);

      const q = supabase
        .from("appointments")
        .select("appointment_date, status, patients(id, profiles(full_name, phone))")
        .order("appointment_date", { ascending: false });
      if (doc?.id) q.eq("doctor_id", doc.id);
      const { data } = await q;
      if (!alive) return;

      const today = new Date().toISOString().slice(0, 10);
      const map = new Map<string, DoctorPatient>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const row of (data ?? []) as any[]) {
        const p = row.patients;
        if (!p?.id) continue;
        const entry =
          map.get(p.id) ??
          ({
            id: p.id,
            name: p.profiles?.full_name ?? "Patient",
            phone: p.profiles?.phone ?? null,
            lastVisit: null,
            nextVisit: null,
            visits: 0,
          } as DoctorPatient);
        entry.visits += 1;
        if (row.appointment_date <= today) {
          if (!entry.lastVisit || row.appointment_date > entry.lastVisit) entry.lastVisit = row.appointment_date;
        } else if (!entry.nextVisit || row.appointment_date < entry.nextVisit) {
          entry.nextVisit = row.appointment_date;
        }
        map.set(p.id, entry);
      }
      setPatients([...map.values()].sort((a, b) => a.name.localeCompare(b.name)));
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  return { doctorId, doctorName, patients, loading };
}
