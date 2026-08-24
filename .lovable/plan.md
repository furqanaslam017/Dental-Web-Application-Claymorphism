# Verdant Dental — Centralized Management System

Add a full RBAC-powered portal on top of the existing public site. Public pages (Home, About, Services, Doctors, Gallery, Contact, Booking UI) stay visually identical; only the data layer under Booking changes.

## Scope & approach

- Enable **Lovable Cloud** (Supabase under the hood) for auth, database, RLS, and realtime.
- Add a `/portal/*` route tree that reuses the existing claymorphism design tokens from `src/styles.css` — no separate admin theme.
- Migrate the current `localStorage` booking store to real DB tables. The public 4-step booking UI stays; it will either book as a signed-in patient or prompt account creation on the final step.

## Roles

`superadmin`, `admin`, `doctor`, `receptionist`, `patient` — stored in a dedicated `user_roles` table (never on `profiles`) with a `has_role()` SECURITY DEFINER function used by all RLS policies.

## Database (migrations)

Tables, all with RLS + explicit GRANTs:
`profiles`, `user_roles`, `doctors`, `patients`, `services`, `appointments`, `clinical_notes`, `invoices`, `activity_logs`, `notifications`.

Key rules:
- Patients self-register; staff accounts are created only by SuperAdmin/Admin via Supabase Admin API in a protected server function.
- DB-level uniqueness on `(doctor_id, date, time_slot)` where `status <> 'cancelled'` to prevent double-booking.
- `activity_logs` written via triggers on sensitive tables.
- Seed the existing `services` and `doctors` from `src/lib/site-data.ts` into DB so Admin CMS can edit them and the public site reads from DB.

## Auth

- Unified `/portal/login` (email+password, Supabase). Post-login redirect based on primary role.
- `/portal/register` for patients only. Email verification on.
- Forgot password → `/portal/reset-password`.
- Protected layout `src/routes/_authenticated/` gates the whole portal subtree; per-portal role checks in each section's `beforeLoad`.
- Single root `onAuthStateChange` listener for cache invalidation.

## Portals

Each portal shares a claymorphism sidebar shell (`PortalShell`) with bento-grid dashboards.

- **/portal/patient** — my appointments, book/reschedule/cancel (24h rule), treatment history, invoices, profile.
- **/portal/receptionist** — master calendar across doctors, walk-in registration, daily check-in queue (realtime), invoice at checkout, patient search.
- **/portal/doctor** — today's agenda, own patients, clinical notes + prescription per appointment, availability/leave requests, weekly stats.
- **/portal/admin** — CRUD doctors/receptionists, services CRUD (feeds public Services page), gallery/CMS, all-doctor appointments, revenue reports.
- **/portal/super-admin** — revenue + growth overview, staff management incl. Admin accounts, audit log viewer, clinic-wide settings, feature toggles.

## Public site integration

- Booking flow (`src/routes/book.tsx`) rewritten to write to `appointments` via a server function. Signed-out users get an inline "create account or continue as returning patient" step before confirmation.
- `services`, `doctors`, `gallery` data loaded from DB via public server fn + narrow `TO anon` SELECT policies, with `site-data.ts` fallbacks removed once seeded.
- Existing `booking-store.ts` localStorage helpers deleted.

## Realtime & notifications

- Supabase Realtime channels on `appointments` for Receptionist queue and Doctor agenda.
- `notifications` table + bell dropdown in `PortalShell` header.

## Design consistency

- Reuse `clay`, `clay-sm`, `clay-teal`, `clay-mint`, `soft-card`, `lift`, `gradient-text` utilities.
- Bento-grid stat cards on every dashboard mirroring the Services grid.
- Tables rendered as soft rounded row-cards, not default admin tables.
- Responsive: staff portals tablet-first, patient portal mobile-first.

## Build order

1. Enable Lovable Cloud.
2. Migration 1: `profiles`, `user_roles`, `has_role()`, trigger to auto-create profile on signup, seed a SuperAdmin.
3. Auth pages: `/portal/login`, `/portal/register`, `/portal/reset-password`, role-based redirect.
4. Migration 2: `services`, `doctors`, `patients`, `appointments`, `clinical_notes`, `invoices`, `activity_logs`, `notifications` with RLS + GRANTs + double-booking constraint. Seed services/doctors.
5. Rewrite booking to hit DB via server fn; delete localStorage store.
6. `PortalShell` + Patient Portal.
7. Receptionist Portal (+ realtime queue).
8. Doctor Portal (+ realtime agenda, clinical notes).
9. Admin Portal (+ CMS wiring public pages to DB).
10. SuperAdmin Portal + audit log viewer.
11. Regression pass on public pages after each stage.

## Technical notes

- Server functions in `src/lib/*.functions.ts` using `createServerFn` + `requireSupabaseAuth`; staff-creation fns load `supabaseAdmin` inside the handler with `await import(...)` and check `has_role(caller, 'admin'|'superadmin')` first.
- Public read-only fetchers (services/doctors/gallery for the marketing site) use a publishable-key server client, not the admin client.
- No Supabase Edge Functions — all logic in TanStack server functions/routes.
- The SuperAdmin bootstrap account credentials will be surfaced to you after the first migration so you can sign in and create the rest.

## Out of scope for this build

- SMS/email reminder delivery (schema + notification rows only; no provider wired).
- Online payment processing (invoices track status; no Stripe integration unless you ask).
- Multi-clinic / multi-location support.

Confirm and I'll start with step 1 (enable Cloud) and step 2 (auth + roles migration).
