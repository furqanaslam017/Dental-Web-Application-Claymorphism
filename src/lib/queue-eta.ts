/** Default minutes the clinic spends per patient — used for queue ETA estimates. */
export const AVG_MINUTES_PER_PATIENT = 15;

export function patientsAhead(myToken: number | null, serving: number) {
  if (myToken == null) return null;
  return Math.max(myToken - Math.max(serving, 0) - 1, 0);
}

export function etaMinutes(ahead: number | null, avg = AVG_MINUTES_PER_PATIENT) {
  if (ahead == null) return null;
  return ahead * avg;
}

export function etaLabel(ahead: number | null, avg = AVG_MINUTES_PER_PATIENT) {
  const mins = etaMinutes(ahead, avg);
  if (mins == null) return null;
  if (mins <= 0) return "You're next — about now";
  const at = new Date(Date.now() + mins * 60_000);
  const time = at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `~${mins} min (around ${time})`;
}
