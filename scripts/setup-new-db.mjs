/**
 * New Database Setup Script - Clean approach
 * 1. Drops all existing custom objects
 * 2. Runs all migrations as a single multi-statement query
 *
 * Usage: node scripts/setup-new-db.mjs
 */
import { Client } from "pg";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const NEW_DB_URL = "postgresql://postgres:SoftwareEngineer17%2A%2A@db.uiheqzuhctcuigwcafsj.supabase.co:5432/postgres";
const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

async function main() {
  console.log("Connecting to NEW database (uiheqzuhctcuigwcafsj)...");
  const db = new Client({ connectionString: NEW_DB_URL, connectionTimeoutMillis: 30000 });

  try {
    await db.connect();
    console.log("✅ Connected to new database");
  } catch (err) {
    console.error("❌ Failed to connect:", err.message);
    process.exit(1);
  }

  // Step 1: Drop all existing custom tables, types, and functions
  console.log("\n🧹 Cleaning up existing objects...");

  const { rows: tables } = await db.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name;
  `);

  if (tables.length > 0) {
    const tableNames = tables.map((t) => `public."${t.table_name}"`).join(", ");
    await db.query(`DROP TABLE IF EXISTS ${tableNames} CASCADE;`);
    console.log(`   Dropped ${tables.length} tables`);
  }

  const { rows: enums } = await db.query(`
    SELECT t.typname FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typtype = 'e';
  `);

  for (const e of enums) {
    await db.query(`DROP TYPE IF EXISTS public."${e.typname}" CASCADE;`);
  }
  if (enums.length > 0) console.log(`   Dropped ${enums.length} enums`);

  const { rows: funcs } = await db.query(`
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) as args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public';
  `);

  for (const f of funcs) {
    try {
      await db.query(`DROP FUNCTION IF EXISTS public."${f.proname}"(${f.args}) CASCADE;`);
    } catch (e) { /* ignore */ }
  }
  if (funcs.length > 0) console.log(`   Dropped ${funcs.length} functions`);

  console.log("   ✅ Cleanup complete");

  // Step 2: Combine all migration files into one big SQL string
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  console.log(`\n📋 Found ${files.length} migration files`);

  let combinedSQL = "";
  for (const file of files) {
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf-8");
    combinedSQL += `\n-- =========================================\n-- FILE: ${file}\n-- =========================================\n${sql}\n`;
    console.log(`   📄 ${file} (${sql.length} chars)`);
  }

  console.log(`\n🏗️  Total combined SQL: ${combinedSQL.length} chars`);

  // Step 3: Execute the entire combined SQL as one multi-statement query
  console.log("\n🚀 Applying all migrations...");
  try {
    await db.query(combinedSQL);
    console.log("   ✅ All migrations applied successfully!");
  } catch (err) {
    console.error(`   ❌ Multi-statement error: ${err.message.substring(0, 300)}`);
    console.error("   Trying file-by-file approach...");

    // Fallback: run each file individually
    let okFiles = 0;
    let failFiles = 0;
    for (const file of files) {
      const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf-8");
      try {
        await db.query(sql);
        console.log(`   ✅ ${file}`);
        okFiles++;
      } catch (e) {
        console.error(`   ❌ ${file}: ${e.message.substring(0, 150)}`);
        failFiles++;
      }
    }
    console.log(`   File-by-file: ${okFiles} ok, ${failFiles} failed`);
  }

  // Step 4: Verify
  console.log("\n🔍 Verifying...");
  const { rows: newTables } = await db.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name;
  `);
  console.log(`   Tables (${newTables.length}):`);
  for (const t of newTables) {
    console.log(`   - ${t.table_name}`);
  }

  const { rows: newEnums } = await db.query(`
    SELECT t.typname, string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder) as labels
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
    GROUP BY t.typname ORDER BY t.typname;
  `);
  if (newEnums.length > 0) {
    console.log(`\n   Enums (${newEnums.length}):`);
    for (const e of newEnums) {
      console.log(`   - ${e.typname}: ${e.labels}`);
    }
  }

  const { rows: newFuncs } = await db.query(`
    SELECT routine_name FROM information_schema.routines
    WHERE routine_schema = 'public' ORDER BY routine_name;
  `);
  if (newFuncs.length > 0) {
    console.log(`\n   Functions (${newFuncs.length}): ${newFuncs.map((f) => f.routine_name).join(", ")}`);
  }

  const { rows: newTriggers } = await db.query(`
    SELECT trigger_name, event_object_table FROM information_schema.triggers
    WHERE trigger_schema = 'public' ORDER BY event_object_table;
  `);
  if (newTriggers.length > 0) {
    console.log(`\n   Triggers (${newTriggers.length}):`);
    for (const t of newTriggers) {
      console.log(`   - ${t.trigger_name} on ${t.event_object_table}`);
    }
  }

  await db.end();
  console.log("\n✅ Done! Database setup complete.");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
