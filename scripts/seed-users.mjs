/**
 * Seed Users Script
 * Creates auth users in the new Supabase project and assigns roles.
 * Uses the Supabase Admin API (service role key) to create users.
 *
 * Usage: node scripts/seed-users.mjs
 */

const SUPABASE_URL = "https://uiheqzuhctcuigwcafsj.supabase.co";
const SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVpaGVxenVoY3RjdWlnd2NhZnNqIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NzQ4MTQ4MSwiZXhwIjoyMTAzMDU3NDgxfQ.eg7GWq2jCYq8ZkR8AfjaLYuSA1kBWNPwjeunxWgfUbk";
const DB_URL = "postgresql://postgres:SoftwareEngineer17%2A%2A@db.uiheqzuhctcuigwcafsj.supabase.co:5432/postgres";

const { Client } = await import("pg");

const USERS = [
  {
    email: "superadmin@verdant.com",
    password: "asdf1234",
    fullName: "Super Admin",
    role: "superadmin",
    phone: "+10000000001",
  },
  {
    email: "admin@verdant.com",
    password: "asdf1234",
    fullName: "Admin User",
    role: "admin",
    phone: "+10000000002",
  },
  {
    email: "events.doctor@verdant.com",
    password: "asdf1234",
    fullName: "Dr. Amelia Chen",
    role: "doctor",
    phone: "+10000000003",
    doctorSlug: "amelia-chen",
  },
  {
    email: "reception@verdant.com",
    password: "asdf1234",
    fullName: "Reception Staff",
    role: "receptionist",
    phone: "+10000000004",
  },
];

async function createAuthUser(user) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: {
        full_name: user.fullName,
        phone: user.phone,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    if (data.message?.includes("already") || data.message?.includes("registered")) {
      console.log(`   ⏭️  ${user.email} already exists, fetching existing user...`);
      // Fetch existing user by email
      const listRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, {
        headers: {
          apikey: SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        },
      });
      const listData = await listRes.json();
      const existing = (listData.users || []).find((u) => u.email === user.email);
      if (existing) return existing;
      throw new Error(`Could not find existing user: ${user.email}`);
    }
    throw new Error(`Failed to create ${user.email}: ${data.message || JSON.stringify(data)}`);
  }
  return data;
}

async function main() {
  console.log("🌱 Seeding users in new Supabase project...\n");

  const db = new Client({ connectionString: DB_URL, connectionTimeoutMillis: 30000 });
  await db.connect();
  console.log("✅ Connected to database\n");

  const createdUsers = [];

  for (const user of USERS) {
    console.log(`📋 Creating: ${user.email} (${user.role})`);
    try {
      const authUser = await createAuthUser(user);
      console.log(`   ✅ Auth user created: ${authUser.id}`);
      createdUsers.push({ ...user, id: authUser.id });
    } catch (err) {
      console.error(`   ❌ ${err.message}`);
      continue;
    }
  }

  // Wait a moment for triggers to fire
  console.log("\n⏳ Waiting 2s for database triggers to complete...");
  await new Promise((r) => setTimeout(r, 2000));

  // Verify profiles were auto-created by handle_new_user trigger
  console.log("\n🔍 Checking auto-created profiles...");
  const { rows: profiles } = await db.query("SELECT id, full_name, email FROM public.profiles ORDER BY email;");
  console.log(`   Profiles (${profiles.length}):`);
  for (const p of profiles) {
    console.log(`   - ${p.email}: ${p.full_name} (${p.id})`);
  }

  // Verify patient records
  const { rows: patients } = await db.query("SELECT id, profile_id FROM public.patients;");
  console.log(`\n   Patients (${patients.length}):`);
  for (const p of patients) {
    console.log(`   - patient ${p.id} -> profile ${p.profile_id}`);
  }

  // Now update roles — the trigger assigns 'patient' role by default
  // We need to add the correct staff roles
  console.log("\n🔑 Assigning staff roles...");
  for (const user of createdUsers) {
    if (user.role === "patient") continue; // already assigned by trigger

    // Delete the default 'patient' role for staff users
    await db.query("DELETE FROM public.user_roles WHERE user_id = $1 AND role = 'patient';", [user.id]);

    // Insert the correct role
    try {
      await db.query("INSERT INTO public.user_roles (user_id, role) VALUES ($1, $2) ON CONFLICT DO NOTHING;", [user.id, user.role]);
      console.log(`   ✅ ${user.email} -> ${user.role}`);
    } catch (err) {
      console.error(`   ❌ ${user.email} role assignment failed: ${err.message}`);
    }
  }

  // Update profile full_name and phone for staff users (trigger may have set empty name)
  console.log("\n📝 Updating profile details...");
  for (const user of createdUsers) {
    try {
      await db.query(
        "UPDATE public.profiles SET full_name = $1, phone = $2 WHERE id = $3;",
        [user.fullName, user.phone, user.id]
      );
      console.log(`   ✅ ${user.email} -> ${user.fullName}, ${user.phone}`);
    } catch (err) {
      console.error(`   ❌ ${user.email} profile update failed: ${err.message}`);
    }
  }

  // Link doctor profile to the doctor auth user
  console.log("\n👨‍⚕️ Linking doctor profiles...");
  for (const user of createdUsers) {
    if (user.role !== "doctor" || !user.doctorSlug) continue;

    try {
      const { rows } = await db.query(
        "UPDATE public.doctors SET profile_id = $1 WHERE slug = $2 RETURNING id, name;",
        [user.id, user.doctorSlug]
      );
      if (rows.length > 0) {
        console.log(`   ✅ Linked ${user.email} -> ${rows[0].name} (slug: ${user.doctorSlug})`);
      } else {
        console.log(`   ⚠️  Doctor with slug '${user.doctorSlug}' not found`);
      }
    } catch (err) {
      console.error(`   ❌ Doctor link failed: ${err.message}`);
    }
  }

  // Remove patient records for non-patient users (trigger auto-creates them)
  console.log("\n🧹 Cleaning up patient records for staff users...");
  for (const user of createdUsers) {
    if (user.role === "patient") continue;
    try {
      await db.query("DELETE FROM public.patients WHERE profile_id = $1;", [user.id]);
      console.log(`   ✅ Removed patient record for ${user.email}`);
    } catch (err) {
      // Non-critical
    }
  }

  // Final verification
  console.log("\n📊 Final verification...");
  const { rows: roleRows } = await db.query(`
    SELECT ur.role, p.email, p.full_name
    FROM public.user_roles ur
    JOIN public.profiles p ON ur.user_id = p.id
    ORDER BY ur.role, p.email;
  `);
  console.log(`\n   User roles (${roleRows.length}):`);
  for (const r of roleRows) {
    console.log(`   - ${r.email}: ${r.role} (${r.full_name})`);
  }

  const { rows: doctorRows } = await db.query(`
    SELECT d.name, d.slug, d.specialization, p.email
    FROM public.doctors d
    LEFT JOIN public.profiles p ON d.profile_id = p.id
    ORDER BY d.name;
  `);
  console.log(`\n   Doctors (${doctorRows.length}):`);
  for (const d of doctorRows) {
    console.log(`   - ${d.name} (${d.slug}, ${d.specialization}) -> ${d.email || "NOT LINKED"}`);
  }

  await db.end();
  console.log("\n✅ Seed complete! All users created with roles.");
  console.log("\n📝 Login credentials:");
  for (const u of USERS) {
    console.log(`   ${u.role.padEnd(12)} | ${u.email} | ${u.password}`);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
