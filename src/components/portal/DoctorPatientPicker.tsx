import { useMemo, useState } from "react";
import { Search, UserRound } from "lucide-react";
import type { DoctorPatient } from "@/hooks/use-doctor";

/** Searchable patient list used across the doctor portal. */
export function DoctorPatientPicker({
  patients,
  selectedId,
  onSelect,
}: {
  patients: DoctorPatient[];
  selectedId: string | null;
  onSelect: (p: DoctorPatient) => void;
}) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return patients;
    return patients.filter((p) => p.name.toLowerCase().includes(term) || (p.phone ?? "").includes(term));
  }, [patients, q]);

  return (
    <div className="rounded-3xl soft-card p-4">
      <label className="flex items-center gap-2 rounded-2xl clay-sm px-3 py-2">
        <Search className="h-4 w-4 text-primary" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search your patients"
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>
      <div className="mt-3 max-h-[26rem] space-y-2 overflow-y-auto pr-1">
        {list.length === 0 && <div className="p-4 text-center text-sm text-muted-foreground">No patients yet.</div>}
        {list.map((p) => (
          <button
            key={p.id}
            onClick={() => onSelect(p)}
            className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors ${
              selectedId === p.id ? "clay-teal" : "hover:bg-white/60"
            }`}
          >
            <span className="grid h-9 w-9 place-items-center rounded-2xl clay-mint">
              <UserRound className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{p.name}</span>
              <span className="block text-xs text-muted-foreground">
                {p.visits} visit{p.visits === 1 ? "" : "s"}
                {p.nextVisit ? ` • next ${p.nextVisit}` : p.lastVisit ? ` • last ${p.lastVisit}` : ""}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
