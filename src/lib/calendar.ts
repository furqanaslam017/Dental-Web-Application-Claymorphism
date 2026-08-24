/** Calendar export helpers — iCal (.ics) files and Google Calendar links. */

export type CalendarEvent = {
  uid: string;
  title: string;
  description?: string;
  location?: string;
  /** yyyy-MM-dd */
  date: string;
  /** HH:mm */
  time: string;
  durationMinutes?: number;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toUtcStamp(d: Date) {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function startEnd(e: CalendarEvent) {
  const start = new Date(`${e.date}T${e.time.length === 5 ? e.time : `${e.time}:00`}`);
  const end = new Date(start.getTime() + (e.durationMinutes ?? 30) * 60_000);
  return { start, end };
}

function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function buildIcs(events: CalendarEvent[], calendarName = "Verdant Dental") {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Verdant Dental//Appointments//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcs(calendarName)}`,
  ];
  const stamp = toUtcStamp(new Date());
  for (const e of events) {
    const { start, end } = startEnd(e);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}@verdantdental`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${toUtcStamp(start)}`,
      `DTEND:${toUtcStamp(end)}`,
      `SUMMARY:${escapeIcs(e.title)}`,
      ...(e.description ? [`DESCRIPTION:${escapeIcs(e.description)}`] : []),
      ...(e.location ? [`LOCATION:${escapeIcs(e.location)}`] : []),
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Dental appointment tomorrow",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function googleCalendarUrl(e: CalendarEvent) {
  const { start, end } = startEnd(e);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${toUtcStamp(start)}/${toUtcStamp(end)}`,
    ...(e.description ? { details: e.description } : {}),
    ...(e.location ? { location: e.location } : {}),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadIcs(filename: string, events: CalendarEvent[]) {
  downloadFile(filename, buildIcs(events), "text/calendar");
}
