# Appointment Flow Architecture

> **Verdant Dental SaaS** — Complete appointment lifecycle from booking to completion, including the interactive teeth chart, token queue, reminders, calendar export, and reporting.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Database Schema](#2-database-schema)
3. [Appointment Status State Machine](#3-appointment-status-state-machine)
4. [Booking Flow (Patient)](#4-booking-flow-patient)
5. [Teeth Chart (Interactive Odontogram)](#5-teeth-chart-interactive-odontogram)
6. [Server Functions (CRUD)](#6-server-functions-crud)
7. [My Appointments Page (Patient Portal)](#7-my-appointments-page-patient-portal)
8. [Reception Calendar (Staff)](#8-reception-calendar-staff)
9. [Doctor Portal](#9-doctor-portal)
10. [Token Queue System](#10-token-queue-system)
11. [Reminders & Notifications](#11-reminders--notifications)
12. [Calendar Export (iCal / Google)](#12-calendar-export-ical--google)
13. [Reports & Analytics](#13-reports--analytics)
14. [Realtime Updates](#14-realtime-updates)
15. [Audit Trail](#15-audit-trail)
16. [File Map](#16-file-map)

---

## 1. Overview

The appointment system is the core module of the Verdant Dental SaaS platform. It handles:

- **Patient self-booking** through a 5-step wizard (Service → Teeth Chart → Doctor → Date/Time → Review)
- **Token-based queue management** with live tracking and ETA estimation
- **Role-based portals** for patients, receptionists, and doctors
- **Realtime updates** via Supabase Postgres Changes (websockets)
- **Automated email reminders** sent 1 day before the appointment
- **Calendar export** (iCal `.ics` and Google Calendar links)
- **Audit logging** for every status change, reschedule, and queue action
- **Daily reports** with CSV export for the front desk

### Tech Stack

| Layer | Technology |
|---|---|
| Framework | TanStack Start (file-based routing) + React |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth + RLS |
| Realtime | Supabase Postgres Changes |
| Validation | Zod schemas |
| Server Functions | `createServerFn` from `@tanstack/react-start` |
| UI | Tailwind CSS + Lucide icons + Sonner toasts |

---

## 2. Database Schema

### `appointments` Table

```
src/integrations/supabase/types.ts:92-176
```

| Column | Type | Description |
|---|---|---|
| `id` | `uuid` (PK) | Auto-generated |
| `patient_id` | `uuid` (FK → patients) | Patient linked to the appointment |
| `doctor_id` | `uuid` (FK → doctors) | Assigned dentist |
| `service_id` | `uuid` (FK → services, nullable) | Dental service booked |
| `appointment_date` | `date` | `yyyy-MM-dd` format |
| `time_slot` | `text` | `HH:mm` format (e.g. `09:30`) |
| `status` | `enum` | See state machine below |
| `token_number` | `int` (nullable) | Auto-assigned sequential token per doctor per day |
| `reason` | `text` (nullable) | Patient's reason — includes teeth chart summary |
| `booked_by` | `uuid` (nullable) | User ID who made the booking |
| `booked_by_role` | `enum` | Role of the booker (`patient`, `receptionist`, etc.) |
| `previous_date` | `date` (nullable) | Original date if rescheduled |
| `previous_time_slot` | `text` (nullable) | Original time if rescheduled |
| `reschedule_count` | `int` | Number of times rescheduled (default 0) |
| `reminder_sent_at` | `timestamptz` (nullable) | When the email reminder was sent |
| `notes` | `text` (nullable) | Internal staff notes |
| `created_at` | `timestamptz` | Auto |
| `updated_at` | `timestamptz` | Auto |

### Foreign Key Relationships

```
appointments.doctor_id   → doctors.id
appointments.patient_id  → patients.id
appointments.service_id  → services.id
```

### Related Tables

- **`clinic_queue`** — Per-doctor, per-day queue state (current token, pause status, avg minutes)
- **`clinical_notes`** — Doctor's notes linked to an appointment (`appointment_id` FK)
- **`invoices`** — Billing records linked to an appointment (`appointment_id` FK)
- **`treatments`** — Treatment plans linked to an appointment (`appointment_id` FK)
- **`tooth_records`** — Per-tooth clinical records (linked to patient, not appointment directly)
- **`notifications`** — In-app + email + SMS alerts sent to patients
- **`activity_logs`** — Audit trail for all appointment actions

### `appointment_status` Enum

```
src/integrations/supabase/types.ts:1556-1563
```

```ts
type appointment_status =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show"
  | "checked_in"
  | "in_progress"
```

---

## 3. Appointment Status State Machine

```
                    ┌──────────┐
                    │ pending  │  (staff-created, walk-in)
                    └────┬─────┘
                         │
                         ▼
              ┌──────────────────┐
              │    confirmed     │  (default for patient self-booking)
              └────┬──┬──┬───────┘
                   │  │  │
        ┌──────────┘  │  └──────────────┐
        ▼             ▼                 ▼
  ┌───────────┐  ┌───────────┐   ┌───────────┐
  │ checked_in │  │ cancelled │   │  no_show  │
  └─────┬─────┘  └───────────┘   └───────────┘
        │
        ▼
  ┌─────────────┐
  │ in_progress │
  └──────┬──────┘
         │
         ▼
  ┌───────────┐
  │ completed │
  └───────────┘
```

**Status transitions and who triggers them:**

| Transition | Triggered By | Function |
|---|---|---|
| (none) → `confirmed` | Patient (self-booking) | `createAppointment` |
| (none) → `pending` | Staff (walk-in) | Staff insert |
| `confirmed` → `checked_in` | Receptionist | `setAppointmentStatus` |
| `confirmed` → `cancelled` | Patient or Staff | `cancelAppointment` / `setAppointmentStatus` |
| `checked_in` → `in_progress` | Doctor / Staff | `setAppointmentStatus` |
| `in_progress` → `completed` | Doctor | `setAppointmentStatus` |
| `confirmed` → `no_show` | Doctor / Staff | `setAppointmentStatus` |
| `cancelled` → `confirmed` | (via reschedule) | `rescheduleAppointment` |

---

## 4. Booking Flow (Patient)

**Route:** `/book`
**File:** `src/routes/book.tsx`

The booking is a **5-step wizard** with a progress bar:

```
Step 0: Service     →  Step 1: Teeth Chart  →  Step 2: Doctor
                                                        │
                                                        ▼
Step 4: Review  ←  Step 3: Date & Time
```

### Step 0 — Choose Service

```
src/routes/book.tsx:202-229
```

- Fetches active services from `services` table (ordered by `sort_order`)
- Displays service icon, title, description, and price range (`price_min` – `price_max`)
- Patient selects one service → stored in `serviceId` state

### Step 1 — Teeth Chart (Odontogram)

```
src/routes/book.tsx:149  (renders <TeethChart />)
```

- **Optional step** — patient can skip
- Interactive SVG-based teeth chart (see [Section 5](#5-teeth-chart-interactive-odontogram))
- Patient taps teeth to mark problem areas
- Selected teeth data is stored in `teeth` state (`TeethMap`)
- On confirm, teeth data is serialized via `summarizeTeeth()` into the `reason` field

### Step 2 — Choose Doctor

```
src/routes/book.tsx:231-256
```

- Fetches active doctors from `doctors` table
- Shows photo, name, specialization, years of experience
- Patient selects one doctor → stored in `doctorId` state

### Step 3 — Pick Date & Time

```
src/routes/book.tsx:258-301
```

- Shows next **14 days** as a horizontal scrollable date picker
- 16 time slots from `09:00` to `17:30` (30-minute intervals)
- Already-booked slots are fetched and shown as **disabled/strikethrough**
- Slot availability check: `booked.some(b => b.doctor_id === doctorId && b.appointment_date === dstr && b.time_slot === t)`

### Step 4 — Review & Confirm

```
src/routes/book.tsx:304-359
```

- Shows summary: service, doctor, date, time, and selected problem teeth
- If user is not logged in → redirects to `/portal/login?redirect=/book`
- On confirm, calls `createAppointment` server function
- On success, shows confirmation screen with **token number**

### Confirmation Screen

```
src/routes/book.tsx:112-134
```

- Displays token number in large text (`#123`)
- Links to `/my-appointments` to view all appointments
- Message: "We'll email you a reminder the day before"

---

## 5. Teeth Chart (Interactive Odontogram)

**File:** `src/components/site/TeethChart.tsx`

This is a custom-built **SVG-based dental chart** (odontogram) that lets patients visually mark problem teeth during booking.

### Data Model

```ts
type ToothInfo = { problems: string[]; note: string };
type TeethMap = Record<number, ToothInfo>;
```

### Tooth Numbering (FDI-style, 1–32)

```
Upper:  1  2  3  4  5  6  7  8 | 9 10 11 12 13 14 15 16
Lower: 32 31 30 29 28 27 26 25 | 24 23 22 21 20 19 18 17
```

Each number maps to a named tooth:

```
src/components/site/TeethChart.tsx:7-14
```

| # | Name | # | Name |
|---|---|---|---|
| 1/16 | Third Molar | 6/11 | Canine |
| 2/15 | Second Molar | 7/10 | Lateral Incisor |
| 3/14 | First Molar | 8/9 | Central Incisor |
| 4/13 | Second Premolar | 17/32 | Third Molar |
| 5/12 | First Premolar | 18/31 | Second Molar |
| | | 19/30 | First Molar |
| | | 20/29 | Second Premolar |
| | | 21/28 | First Premolar |
| | | 22/27 | Canine |
| | | 23/26 | Lateral Incisor |
| | | 24/25 | Central Incisor |

### Tooth Types (Visual Rendering)

```
src/components/site/TeethChart.tsx:29-59
```

Each tooth is rendered as an SVG path with a specific shape:

- **MOLAR** — Rounded with cusps and grooves (teeth 1,2,3,14,15,16,17,18,19,30,31,32)
- **PREMOLAR** — Smaller rounded shape with a single groove (teeth 4,5,12,13,20,21,28,29)
- **CANINE** — Pointed shape (teeth 6,11,22,27)
- **INCISOR** — Flat rectangular shape (teeth 7,8,9,10,23,24,25,26)

### Arch Layout

```
src/components/site/TeethChart.tsx:63-84
```

Teeth are positioned along a **curved arch** using parametric math:

```ts
function calculateArchPositions({ cx, cy, rx, ry, startAngle, endAngle, numbers })
```

- **Upper arch**: center `(350, 440)`, radii `(230, 260)`, angles `190° → 350°`
- **Lower arch**: center `(350, 460)`, radii `(230, 260)`, angles `170° → 10°`
- Each tooth is rotated to face outward from the arch center
- Labels are positioned radially outside each tooth

### Interaction

1. **Click a tooth** → toggles selection (adds/removes from `TeethMap`)
2. **Selected tooth** → opens a detail panel below the chart:
   - **Problem checkboxes**: Caries/Cavity, Pain, Sensitivity, Chipped/Broken, Discoloration, Loose tooth, Gum swelling, Filling/Root canal
   - **Free-text note** for additional context
3. **Hover** → shows tooth name tooltip + scale animation (1.4×)
4. **Red dot indicator** appears on teeth with marked problems
5. **Clear all** button resets the entire chart

### Serialization

```
src/components/site/TeethChart.tsx:363-374
```

```ts
function summarizeTeeth(map: TeethMap): string
```

Converts the teeth map into a pipe-delimited string saved as the appointment `reason`:

```
Tooth #3 (First Molar): Caries / Cavity, Pain | Tooth #9 (Central Incisor): Chipped / Broken, sensitive to cold
```

---

## 6. Server Functions (CRUD)

**File:** `src/lib/appointments.functions.ts`

All functions use `createServerFn` with `requireSupabaseAuth` middleware.

### `createAppointment` (POST)

```
src/lib/appointments.functions.ts:13-58
```

**Input (Zod validated):**
```ts
{
  service_id: string,
  doctor_id: string (uuid),
  appointment_date: string (yyyy-MM-dd),
  time_slot: string (HH:mm),
  reason?: string (max 500 chars)
}
```

**Logic:**
1. Look up patient profile via `profile_id` from auth context
2. Insert into `appointments` with `status: "confirmed"`, `booked_by: userId`, `booked_by_role: "patient"`
3. `token_number` is auto-generated by a DB trigger (sequential per doctor per day)
4. If slot conflict (PG error `23505`) → throws "That slot was just booked"
5. Logs to `activity_logs` with action `appointment.created`

**Returns:** `{ id, token_number }`

### `cancelAppointment` (POST)

```
src/lib/appointments.functions.ts:60-92
```

**Input:** `{ id: string (uuid) }`

**Logic:**
1. Fetches current status (for audit trail)
2. Updates `status` to `"cancelled"`
3. Logs to `activity_logs` with action `appointment.cancelled`

**Returns:** `{ ok: true }`

### `setAppointmentStatus` (POST)

```
src/lib/appointments.functions.ts:95-145
```

**Input:**
```ts
{
  id: string (uuid),
  status: "pending" | "confirmed" | "checked_in" | "in_progress" | "completed" | "cancelled" | "no_show"
}
```

**Logic:**
1. Fetches current status (for audit before/after trail)
2. Updates status
3. Logs to `activity_logs` with action `appointment.status_{newStatus}`

**Returns:** `{ ok: true }`

### `rescheduleAppointment` (POST)

```
src/lib/appointments.functions.ts:149-245
```

**Input:**
```ts
{
  id: string (uuid),
  appointment_date: string (yyyy-MM-dd),
  time_slot: string (HH:mm),
  doctor_id?: string (uuid)  // optional — keeps same doctor if omitted
}
```

**Logic:**
1. Fetches current appointment details (including `reschedule_count` and patient's `profile_id`)
2. **Slot conflict check** — queries for existing non-cancelled appointment with same doctor+date+time
3. **Re-issues token number** — finds highest token for that doctor on the new date, increments by 1
4. Updates appointment: new date, time, doctor, token, `status: "confirmed"`, stores `previous_date` and `previous_time_slot`, increments `reschedule_count`, resets `reminder_sent_at`
5. Logs to `activity_logs` with action `appointment.rescheduled`
6. **Sends notification** to patient via `notifyUser()` (email + SMS) with new token and time

**Returns:** `{ ok, token_number, appointment_date, time_slot }`

---

## 7. My Appointments Page (Patient Portal)

**Route:** `/my-appointments`
**File:** `src/routes/my-appointments.tsx`

### Features

| Feature | Description |
|---|---|
| **Stats cards** | Upcoming count, total visits, "Book a new visit" CTA |
| **Live queue today** | Shows today's appointments with real-time token tracking |
| **Alert preferences** | Toggle in-app / email / SMS notifications |
| **Delivery verification** | Shows if email is verified and SMS is configured |
| **Test alert** | Sends a real test message on all enabled channels |
| **Calendar export** | Download all upcoming visits as `.ics` or add to Google Calendar |
| **Upcoming section** | List of future non-cancelled appointments |
| **History section** | Past and cancelled appointments |
| **Notification history** | Last 40 in-app notifications (queue updates, reminders) |
| **Invoices** | Bills linked to the patient |
| **Reschedule dialog** | Modal to pick new date + time slot |
| **Cancel** | One-click cancel with toast confirmation |
| **WhatsApp** | Deep link to clinic WhatsApp with pre-filled appointment info |

### Data Loading

```
src/routes/my-appointments.tsx:94-148
```

- `load()` — fetches all appointments with joined `services(title)` and `doctors(name, specialization)`
- `loadQueue()` — fetches today's `clinic_queue` rows for live token display
- `loadInvoices()` — fetches patient's invoices
- `loadPrefs()` — fetches notification preferences from `profiles`
- `loadHistory()` — fetches last 40 `notifications`
- `loadDelivery()` — calls `getDeliveryStatus` server fn for email/SMS verification status

### Realtime

```
src/routes/my-appointments.tsx:162-175
```

- Subscribes to `appointments`, `invoices`, `notifications`, and `clinic_queue` tables
- Any DB change instantly re-renders the relevant section
- Queue changes update the "Now serving" display in real-time

### Appointment Row Component

```
src/routes/my-appointments.tsx:596-660
```

Each appointment row shows:
- Calendar icon + date + time
- Service title + doctor name
- Token number badge
- Status pill (color-coded)
- Google Calendar link
- `.ics` download button
- WhatsApp link
- Reschedule button
- Cancel button

### Status Pill Colors

```
src/routes/my-appointments.tsx:661-672
```

| Status | Color |
|---|---|
| `confirmed` | Mint / emerald |
| `pending` | Amber |
| `completed` | Sky blue |
| `cancelled` | Rose |
| `no_show` | Rose |
| `checked_in` | Teal |
| `in_progress` | Teal |

---

## 8. Reception Calendar (Staff)

**Route:** `/portal/reception/calendar`
**File:** `src/routes/portal.reception.calendar.tsx`

**Guard:** `receptionist`, `admin`, `superadmin`

### Features

| Feature | Description |
|---|---|
| **Stats** | Today's total, checked-in count, pending count |
| **Token queue panel** | Per-doctor queue with "Call next", Pause/Resume, Reset, Avg min/patient |
| **Search** | Filter by patient name, doctor name, or service title |
| **Appointment list** | All upcoming appointments with patient info, token, service, doctor |
| **Quick actions** | Check in, Complete, Cancel, Bill, WhatsApp reminder, Copy live queue link |
| **Invoice modal** | Create invoice with amount, payment method (cash/card/bank/insurance), notes |
| **Live link** | Generates `/queue?d={doctorId}&t={token}` URL for sharing with patients |

### Queue Controls

```
src/routes/portal.reception.calendar.tsx:183-221
```

- **Call Next** → `advanceToken()` — bumps `current_token` by 1, alerts the called patient + next patient
- **Reset** → `setCurrentToken({ current_token: 0 })` — resets queue with a reason
- **Pause/Resume** → `setQueuePaused()` — pauses with a patient-visible reason
- **Avg min/patient** → `setQueueAvgMinutes()` — tunes ETA calculation (3–120 min range)

---

## 9. Doctor Portal

**Route:** `/portal/doctor`
**File:** `src/routes/portal.doctor.tsx`

**Guard:** `doctor`, `admin`, `superadmin`

### Features

- **Stats**: Today's count, this week's count, completed count
- **Today's schedule**: List of today's appointments with patient name, service, reason
- **Quick actions**: Mark as `completed` or `no_show`
- **Realtime**: Subscribes to `appointments` table changes
- **Doctor linking**: Auto-detects doctor profile via `doctors.profile_id = auth.user.id`

---

## 10. Token Queue System

### Queue Table (`clinic_queue`)

```
src/integrations/supabase/types.ts:316-359
```

| Column | Type | Description |
|---|---|---|
| `doctor_id` | `uuid` (FK) | Doctor for this queue |
| `queue_date` | `date` | The day this queue is active |
| `current_token` | `int` | The token currently being served |
| `is_paused` | `boolean` | Whether the queue is paused |
| `pause_reason` | `text` | Patient-visible reason for pause |
| `avg_minutes` | `int` | Average consultation time (for ETA) |
| `last_reset_reason` | `text` | Reason for last queue reset |

**Unique constraint:** `(doctor_id, queue_date)`

### Queue Functions

**File:** `src/lib/queue.functions.ts`

| Function | Description |
|---|---|
| `setCurrentToken` | Manually set the current token (used for reset) |
| `advanceToken` | Bump token by 1 + alert called patient (email+SMS) and next patient (SMS) |
| `setQueuePaused` | Pause/resume with a reason |
| `setQueueAvgMinutes` | Tune average minutes per patient for ETA |

### ETA Calculation

**File:** `src/lib/queue-eta.ts`

```ts
function patientsAhead(myToken, serving)  →  max(myToken - serving - 1, 0)
function etaMinutes(ahead, avg)           →  ahead × avg
function etaLabel(ahead, avg)             →  "~45 min (around 2:30 PM)"
```

Default average: **15 minutes per patient** (configurable per doctor per day).

### Token Number Assignment

Token numbers are assigned by a **PostgreSQL trigger** on the `appointments` table:
- Sequential per `doctor_id` + `appointment_date`
- On reschedule, a new token is issued for the new day (old token is released)

---

## 11. Reminders & Notifications

### Email Reminders (Cron)

**File:** `src/routes/api/public/hooks/send-reminders.ts`

**Endpoint:** `POST /api/public/hooks/send-reminders`

**How it works:**
1. Triggered daily by `pg_cron` (Supabase scheduled function)
2. Queries appointments where `appointment_date = tomorrow` AND `reminder_sent_at IS NULL` AND `status IN (confirmed, pending)`
3. For each appointment, sends a styled HTML email via **Lovable Connector Gateway → Gmail API**
4. Email includes: patient name, service, doctor, date, time, token number, WhatsApp confirm button
5. After sending, updates `reminder_sent_at` to prevent duplicates
6. Also inserts a `notifications` row for in-app history

**De-duplication:** The `reminder_sent_at` column ensures reminders are sent only once per appointment, even if the cron runs multiple times.

### In-App / SMS / Email Notifications

**File:** `src/lib/alerts.server.ts` (imported by queue + reschedule functions)

```ts
notifyUser(supabase, {
  userId, title, message, type, link,
  channels: { email: true, sms: true }
})
```

- Inserts a row into `notifications` table (always — for in-app)
- Sends email if `profiles.notify_email = true`
- Sends SMS if `profiles.notify_sms = true`

### Notification Preferences

Patients can toggle preferences on `/my-appointments`:

```
src/routes/my-appointments.tsx:317-341
```

| Channel | Profile Column | Default |
|---|---|---|
| In-app alerts | `notify_inapp` | `true` |
| Email alerts | `notify_email` | `false` |
| SMS alerts | `notify_sms` | `false` |

### Queue Alerts (Real-time)

When `advanceToken` is called:

1. **Called patient** (token = next) → receives email + SMS: "It's your turn — token #N"
2. **Next patient** (token = next+1) → receives SMS: "You're next — token #N+1"

### Reschedule Alerts

When `rescheduleAppointment` is called:

→ Patient receives email + SMS: "Your visit moved to {date} at {time}. Your new token is #N."

---

## 12. Calendar Export (iCal / Google)

**File:** `src/lib/calendar.ts`

### iCal (.ics) Generation

```ts
function buildIcs(events: CalendarEvent[], calendarName = "Verdant Dental"): string
```

- Generates a valid `VCALENDAR` with `VEVENT` entries
- Each event includes: UID, start/end timestamps (UTC), summary, description, location
- Adds a `VALARM` trigger (1 day before) as a reminder
- Downloaded as a `.ics` file via `downloadIcs()`

### Google Calendar Link

```ts
function googleCalendarUrl(e: CalendarEvent): string
```

- Generates a `https://calendar.google.com/calendar/render` URL with event details
- Opens in a new tab — user saves it to their Google Calendar

### Calendar Event Mapping

```
src/routes/my-appointments.tsx:42-52
```

```ts
function apptEvent(a: Appointment): CalendarEvent {
  return {
    uid: a.id,
    title: `${a.services?.title} — Verdant Dental`,
    description: `With ${a.doctors.name}. Token #${a.token_number}. Live queue: ${origin}/queue`,
    location: clinic.address,
    date: a.appointment_date,
    time: a.time_slot,
    durationMinutes: 30,
  };
}
```

### Export Options on My Appointments Page

- **Single appointment**: "Google" button + ".ics" button per row
- **All upcoming**: "Download .ics" button exports all upcoming visits at once

---

## 13. Reports & Analytics

**Route:** `/portal/reception/reports`
**File:** `src/routes/portal.reception.reports.tsx`

**Guard:** `receptionist`, `admin`, `superadmin`

### Daily Report Features

| Feature | Description |
|---|---|
| **Date picker** | Select any date to view its report |
| **Stat cards** | Appointments, Completed, Cancelled/No-show, Revenue |
| **Appointments list** | All appointments for the date with time, patient, service, doctor, status |
| **Payments received** | Paid invoices with amount, patient, payment method, time |
| **Cancellations** | Cancelled and no-show appointments |
| **CSV export** | Downloads all data as a CSV file |
| **Print** | Browser print for physical copies |

### CSV Export Format

```
Section, Detail, Status, Amount
Appointment, "09:30 John Doe / Dr. Smith / Cleaning", confirmed, ""
Invoice, "John Doe", paid, "1500"
Summary, "Revenue collected", paid, "1500"
```

---

## 14. Realtime Updates

### Hook: `useRealtimeTable`

```
src/hooks/use-realtime.ts
```

Subscribes to Supabase Postgres Changes on a table and calls a callback on any INSERT/UPDATE/DELETE.

### Realtime Subscriptions by Page

| Page | Tables Subscribed |
|---|---|
| `/my-appointments` | `appointments`, `invoices`, `notifications`, `clinic_queue` |
| `/portal/reception/calendar` | `appointments`, `clinic_queue` |
| `/portal/doctor` | `appointments` (manual channel subscription) |

### How It Works

1. Component mounts → `useRealtimeTable("appointments", callback)` creates a Supabase channel
2. Any DB change (from any user or server process) triggers the callback
3. Callback re-fetches data from Supabase → UI updates instantly
4. Component unmounts → channel is removed

---

## 15. Audit Trail

**File:** `src/lib/audit.server.ts` (imported dynamically)

Every appointment action is logged to the `activity_logs` table:

```ts
{
  actorId: userId,
  action: string,           // e.g. "appointment.created"
  targetTable: "appointments",
  targetId: appointmentId,
  metadata: { ... }         // before/after values, doctor, date, time, token
}
```

### Logged Actions

| Action | Trigger |
|---|---|
| `appointment.created` | New booking |
| `appointment.cancelled` | Cancellation |
| `appointment.status_{status}` | Any status change (check-in, complete, no-show, etc.) |
| `appointment.rescheduled` | Reschedule with before/after dates and tokens |
| `queue.call_next` | Token advanced |
| `queue.reset` | Queue reset with reason |
| `queue.paused` / `queue.resumed` | Queue pause/resume |
| `queue.eta_changed` | Average minutes changed |

---

## 16. File Map

### Core Appointment Files

```
src/
├── lib/
│   ├── appointments.functions.ts    # Server functions: create, cancel, setStatus, reschedule
│   ├── queue.functions.ts           # Server functions: advance token, pause, reset, avg minutes
│   ├── queue-eta.ts                 # ETA calculation helpers
│   ├── calendar.ts                  # iCal + Google Calendar export helpers
│   ├── alerts.server.ts             # notifyUser() — sends in-app + email + SMS
│   ├── audit.server.ts              # logActivity() — writes to activity_logs
│   └── site-data.ts                 # Clinic info (address, whatsapp, time slots)
├── components/
│   └── site/
│       └── TeethChart.tsx           # Interactive SVG odontogram component
├── routes/
│   ├── book.tsx                     # 5-step booking wizard (patient)
│   ├── my-appointments.tsx          # Patient appointment management page
│   ├── portal.doctor.tsx            # Doctor's today schedule
│   ├── portal.reception.calendar.tsx  # Reception master calendar + queue control
│   ├── portal.reception.reports.tsx   # Daily report with CSV export
│   └── api/public/hooks/
│       └── send-reminders.ts        # Cron endpoint: email reminders for tomorrow's appointments
├── hooks/
│   └── use-realtime.ts              # useRealtimeTable() hook for Supabase realtime
└── integrations/
    └── supabase/
        ├── types.ts                 # Generated Supabase types (full DB schema)
        ├── client.ts                # Supabase browser client
        └── auth-middleware.ts       # requireSupabaseAuth middleware for server functions
```

### Database Tables Involved

```
appointments          → Core appointment records
clinic_queue          → Per-doctor daily queue state
patients              → Patient profiles (FK from appointments)
doctors               → Doctor profiles (FK from appointments)
services              → Dental services (FK from appointments)
clinical_notes        → Doctor notes linked to appointments
invoices              → Billing linked to appointments
treatments            → Treatment plans linked to appointments
tooth_records         → Per-tooth clinical records
notifications         → In-app + channel notification history
activity_logs         → Audit trail
profiles              → User profiles (notification preferences)
```

---

## Architecture Diagram (Text)

```
┌─────────────────────────────────────────────────────────────────┐
│                        PATIENT FLOW                              │
│                                                                  │
│  /book (5-step wizard)                                           │
│  ┌────────┐  ┌─────────┐  ┌────────┐  ┌──────────┐  ┌───────┐ │
│  │Service │→ │TeethChart│→ │Doctor │→ │Date&Time │→ │Review │ │
│  └────────┘  └─────────┘  └────────┘  └──────────┘  └───┬───┘ │
│                                                          │     │
│                                          createAppointment│     │
│                                              ↓           │     │
│  ┌─────────────────────────────────────────────────────┐ │     │
│  │              Supabase: appointments                  │◄┘     │
│  │  (id, patient_id, doctor_id, service_id,            │       │
│  │   date, time_slot, status, token_number, reason)     │       │
│  └──────────────────────┬──────────────────────────────┘       │
│                         │                                        │
│         ┌───────────────┼───────────────┐                       │
│         ↓               ↓               ↓                       │
│  /my-appointments   /portal/doctor   /portal/reception         │
│  (patient view)     (doctor view)    (staff view)               │
│                                                                  │
│  Features:         Features:      Features:                      │
│  - View/Cancel     - Today list   - Queue control               │
│  - Reschedule      - Complete     - Check-in/Complete           │
│  - Calendar export - No-show      - Billing                     │
│  - Live queue      - Realtime     - WhatsApp reminders          │
│  - Alert prefs                    - Reports + CSV               │
│  - Notification history                                          │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                     QUEUE & REMINDERS                            │
│                                                                  │
│  clinic_queue (per doctor, per day)                              │
│  ┌────────────────────────────────────┐                          │
│  │ current_token | is_paused | avg_min │                          │
│  └───────────────┬────────────────────┘                          │
│                  │                                               │
│  advanceToken()  →  alerts called patient (email+SMS)            │
│                  →  alerts next patient (SMS)                    │
│                                                                  │
│  ETA = (myToken - currentToken - 1) × avg_minutes                │
│                                                                  │
│  Cron: /api/public/hooks/send-reminders                          │
│  → Emails patients with tomorrow's appointments                  │
│  → De-duplicated via reminder_sent_at                            │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                       AUDIT & LOGGING                            │
│                                                                  │
│  Every action → activity_logs                                    │
│  (actor, action, target_table, target_id, metadata)             │
│                                                                  │
│  appointment.created / .cancelled / .status_* / .rescheduled     │
│  queue.call_next / .reset / .paused / .resumed / .eta_changed   │
└─────────────────────────────────────────────────────────────────┘
```

---

*Generated from codebase analysis — Verdant Dental SaaS*
