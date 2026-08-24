/**
 * Database Transfer Script
 * Transfers schema + data from old Supabase project to new Supabase project
 * using direct Postgres connections.
 *
 * Usage: node scripts/transfer-db.mjs
 */
import { Client } from "pg";

const OLD_DB_URL = "postgresql://postgres:SoftwareEngineer17%2A%2A@db.uxdtlwpqmydvlhseezls.supabase.co:5432/postgres";
const NEW_DB_URL = "postgresql://postgres:SoftwareEngineer17%2A%2A@db.uiheqzuhctcuigwcafsj.supabase.co:5432/postgres";

// Tables in dependency order (parents first)
const TABLES_ORDER = [
  "profiles",
  "user_roles",
  "doctors",
  "services",
  "patients",
  "appointments",
  "clinic_queue",
  "invoices",
  "invoice_items",
  "payments",
  "treatments",
  "treatment_plans",
  "treatment_plan_items",
  "prescriptions",
  "prescription_items",
  "medical_notes",
  "dental_chart",
  "dental_chart_teeth",
  "expenses",
  "expense_categories",
  "inventory_items",
  "inventory_transactions",
  "payment_plans",
  "payment_plan_installments",
  "insurance_claims",
  "hero_slides",
  "notifications",
  "audit_logs",
  "activity_log",
];

async function main() {
  const oldDb = new Client({ connectionString: OLD_DB_URL, connectionTimeoutMillis: 15000 });
  const newDb = new Client({ connectionString: NEW_DB_URL, connectionTimeoutMillis: 15000 });

  console.log("Connecting to OLD database (uxdtlwpqmydvlhseezls)...");
  try {
    await oldDb.connect();
    console.log("✅ Connected to old database");
  } catch (err) {
    console.error("❌ Failed to connect to old database:", err.message);
    console.error("   Password might be different for old project. Check Supabase Dashboard → Settings → Database");
    process.exit(1);
  }

  console.log("Connecting to NEW database (uiheqzuhctcuigwcafsj)...");
  try {
    await newDb.connect();
    console.log("✅ Connected to new database");
  } catch (err) {
    console.error("❌ Failed to connect to new database:", err.message);
    process.exit(1);
  }

  // Step 1: Get all custom tables from old DB
  console.log("\n📋 Discovering tables in old database...");
  const { rows: tableRows } = await oldDb.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name;
  `);
  const allTables = tableRows.map((r) => r.table_name);
  console.log(`   Found ${allTables.length} tables: ${allTables.join(", ")}`);

  // Step 2: Get all enums
  console.log("\n📋 Discovering enums...");
  const { rows: enumRows } = await oldDb.query(`
    SELECT t.typname, e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
    ORDER BY t.typname, e.enumsortorder;
  `);
  const enums = {};
  enumRows.forEach((r) => {
    if (!enums[r.typname]) enums[r.typname] = [];
    enums[r.typname].push(r.enumlabel);
  });
  console.log(`   Found ${Object.keys(enums).length} enums: ${Object.keys(enums).join(", ")}`);

  // Step 3: Get all functions
  console.log("\n📋 Discovering functions...");
  const { rows: funcRows } = await oldDb.query(`
    SELECT routine_name, routine_type
    FROM information_schema.routines
    WHERE routine_schema = 'public'
    ORDER BY routine_name;
  `);
  console.log(`   Found ${funcRows.length} functions`);

  // Step 4: Get all triggers
  console.log("\n📋 Discovering triggers...");
  const { rows: triggerRows } = await oldDb.query(`
    SELECT trigger_name, event_object_table, action_timing, event_manipulation, action_statement
    FROM information_schema.triggers
    WHERE trigger_schema = 'public'
    ORDER BY event_object_table, trigger_name;
  `);
  console.log(`   Found ${triggerRows.length} triggers`);

  // Step 5: Get DDL for all objects using pg_get_functiondef and table definitions
  // We'll dump schema using a comprehensive approach
  console.log("\n🏗️  Extracting schema DDL...");

  // Get CREATE TABLE statements
  const { rows: ddlRows } = await oldDb.query(`
    SELECT
      c.relname as table_name,
      pg_get_tabledef(c.oid) as ddl
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r';
  `).catch(() => ({ rows: [] }));

  // If pg_get_tabledef doesn't exist, build DDL manually
  let schemaDDL = "";

  // Create enums
  for (const [enumName, labels] of Object.entries(enums)) {
    schemaDDL += `CREATE TYPE IF NOT EXISTS public.${enumName} AS ENUM (${labels.map((l) => `'${l}'`).join(", ")});\n`;
  }

  // Get column definitions for each table
  for (const table of allTables) {
    const { rows: colRows } = await oldDb.query(`
      SELECT
        column_name,
        data_type,
        character_maximum_length,
        column_default,
        is_nullable,
        udt_name,
        numeric_precision,
        numeric_scale
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
      ORDER BY ordinal_position;
    `, [table]);

    const { rows: pkRows } = await oldDb.query(`
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_schema = 'public' AND tc.table_name = $1 AND tc.constraint_type = 'PRIMARY KEY';
    `, [table]);

    const { rows: fkRows } = await oldDb.query(`
      SELECT
        kcu.column_name,
        ccu.table_name AS foreign_table,
        ccu.column_name AS foreign_column
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
      WHERE tc.table_schema = 'public' AND tc.table_name = $1 AND tc.constraint_type = 'FOREIGN KEY';
    `, [table]);

    const { rows: uniqueRows } = await oldDb.query(`
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_schema = 'public' AND tc.table_name = $1 AND tc.constraint_type = 'UNIQUE';
    `, [table]);

    const columns = colRows.map((col) => {
      let typeStr = col.data_type;
      if (col.data_type === "character varying" && col.character_maximum_length) {
        typeStr = `varchar(${col.character_maximum_length})`;
      } else if (col.data_type === "USER-DEFINED") {
        typeStr = `public.${col.udt_name}`;
      } else if (col.data_type === "ARRAY") {
        typeStr = `public.${col.udt_name}[]`;
      } else if (col.data_type === "numeric" && col.numeric_precision !== null) {
        typeStr = `numeric(${col.numeric_precision}${col.numeric_scale ? `,${col.numeric_scale}` : ""})`;
      }
      let colDef = `  "${col.column_name}" ${typeStr}`;
      if (col.is_nullable === "NO") colDef += " NOT NULL";
      if (col.column_default) colDef += ` DEFAULT ${col.column_default}`;
      return colDef;
    });

    // Add PK constraint
    if (pkRows.length > 0) {
      columns.push(`  PRIMARY KEY (${pkRows.map((r) => `"${r.column_name}"`).join(", ")})`);
    }

    // Add FK constraints
    fkRows.forEach((fk) => {
      columns.push(`  FOREIGN KEY ("${fk.column_name}") REFERENCES public."${fk.foreign_table}" ("${fk.foreign_column}") ON DELETE CASCADE`);
    });

    // Add unique constraints
    if (uniqueRows.length > 0) {
      columns.push(`  UNIQUE (${uniqueRows.map((r) => `"${r.column_name}"`).join(", ")})`);
    }

    schemaDDL += `\nCREATE TABLE IF NOT EXISTS public."${table}" (\n${columns.join(",\n")}\n);\n`;
    schemaDDL += `GRANT ALL ON public."${table}" TO service_role;\n`;
    schemaDDL += `GRANT SELECT, INSERT, UPDATE, DELETE ON public."${table}" TO authenticated;\n`;
  }

  // Get RLS policies
  const { rows: policyRows } = await oldDb.query(`
    SELECT
      schemaname,
      tablename,
      policyname,
      permissive,
      roles,
      cmd,
      qual,
      with_check
    FROM pg_policies
    WHERE schemaname = 'public'
    ORDER BY tablename, policyname;
  `);

  // Enable RLS on all tables
  for (const table of allTables) {
    schemaDDL += `\nALTER TABLE public."${table}" ENABLE ROW LEVEL SECURITY;\n`;
  }

  // Add policies
  for (const p of policyRows) {
    const roles = p.roles === "{authenticated}" ? "authenticated" : p.roles;
    let policySQL = `CREATE POLICY "${p.policyname}" ON public."${p.tablename}" FOR ${p.cmd} TO ${roles}`;
    if (p.qual) policySQL += ` USING (${p.qual})`;
    if (p.with_check) policySQL += ` WITH CHECK (${p.with_check})`;
    policySQL += `;\n`;
    schemaDDL += policySQL;
  }

  // Get function definitions
  const { rows: funcDefRows } = await oldDb.query(`
    SELECT
      n.nspname as schema,
      p.proname as name,
      pg_get_functiondef(p.oid) as definition
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
    ORDER BY p.proname;
  `);
  for (const f of funcDefRows) {
    schemaDDL += `\n${f.definition};\n`;
  }

  // Get triggers
  const { rows: trigDefRows } = await oldDb.query(`
    SELECT
      event_object_table as table_name,
      pg_get_triggerdef(oid) as trigger_def
    FROM information_schema.triggers
    WHERE trigger_schema = 'public'
    ORDER BY event_object_table;
  `);
  for (const t of trigDefRows) {
    schemaDDL += `\n${t.trigger_def};\n`;
  }

  console.log(`   Schema DDL: ${schemaDDL.length} chars`);

  // Step 6: Apply schema to new DB
  console.log("\n🏗️  Applying schema to new database...");
  try {
    await newDb.query("SET session_replication_role = 'replica';");
    // Execute in chunks to avoid issues
    const statements = schemaDDL.split(/;(?=\n)/).filter((s) => s.trim().length > 0);
    let applied = 0;
    for (const stmt of statements) {
      try {
        await newDb.query(stmt + ";");
        applied++;
      } catch (err) {
        if (!err.message.includes("already exists")) {
          console.error(`   ⚠️  Schema statement failed: ${err.message.substring(0, 100)}`);
          console.error(`   Statement: ${stmt.substring(0, 100)}...`);
        }
      }
    }
    console.log(`   ✅ Applied ${applied} schema statements`);
  } catch (err) {
    console.error(`   ❌ Schema application error: ${err.message}`);
  }

  // Step 7: Transfer data table by table
  console.log("\n📦 Transferring data...");
  let totalRows = 0;

  for (const table of allTables) {
    try {
      // Read data from old DB
      const { rows } = await oldDb.query(`SELECT * FROM public."${table}";`);
      if (rows.length === 0) {
        console.log(`   ⏭️  ${table}: 0 rows (skipped)`);
        continue;
      }

      // Get column names
      const colNames = Object.keys(rows[0]);
      const colList = colNames.map((c) => `"${c}"`).join(", ");
      const placeholders = colNames.map((_, i) => `$${i + 1}`).join(", ");

      // Insert into new DB
      let inserted = 0;
      for (const row of rows) {
        try {
          const values = colNames.map((c) => row[c]);
          await newDb.query(
            `INSERT INTO public."${table}" (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING;`,
            values
          );
          inserted++;
        } catch (err) {
          if (!err.message.includes("duplicate key") && !err.message.includes("conflict")) {
            console.error(`   ⚠️  ${table} row insert failed: ${err.message.substring(0, 120)}`);
          }
        }
      }
      totalRows += inserted;
      console.log(`   ✅ ${table}: ${inserted}/${rows.length} rows transferred`);
    } catch (err) {
      console.error(`   ❌ ${table}: ${err.message.substring(0, 120)}`);
    }
  }

  // Reset replication role
  await newDb.query("SET session_replication_role = 'origin';");

  console.log(`\n🎉 Transfer complete! Total rows transferred: ${totalRows}`);

  // Step 8: Verify
  console.log("\n🔍 Verifying...");
  for (const table of allTables) {
    try {
      const { rows } = await newDb.query(`SELECT count(*) as cnt FROM public."${table}";`);
      console.log(`   ${table}: ${rows[0].cnt} rows`);
    } catch (err) {
      console.log(`   ${table}: table not found`);
    }
  }

  await oldDb.end();
  await newDb.end();
  console.log("\n✅ Done! Both connections closed.");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
