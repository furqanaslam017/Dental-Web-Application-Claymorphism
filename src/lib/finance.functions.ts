import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ============================================================
// EXPENSES
// ============================================================

export const createExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      category: z.string().max(60).default("general"),
      description: z.string().min(1).max(500),
      amount: z.number().min(0).max(10_000_000),
      expense_date: z.string().optional(),
      payment_method: z.string().max(60).nullable().optional(),
      vendor: z.string().max(200).nullable().optional(),
      receipt_url: z.string().url().nullable().optional(),
      status: z.enum(["pending", "approved", "rejected"]).default("approved"),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("expenses")
      .insert({
        category: data.category,
        description: data.description,
        amount: data.amount,
        expense_date: data.expense_date ?? new Date().toISOString().slice(0, 10),
        payment_method: data.payment_method ?? null,
        vendor: data.vendor ?? null,
        receipt_url: data.receipt_url ?? null,
        status: data.status,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "expense.created",
      targetTable: "expenses",
      targetId: row.id,
      metadata: { amount: data.amount, category: data.category },
    });

    return { id: row.id };
  });

export const updateExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      category: z.string().max(60).optional(),
      description: z.string().min(1).max(500).optional(),
      amount: z.number().min(0).max(10_000_000).optional(),
      expense_date: z.string().optional(),
      payment_method: z.string().max(60).nullable().optional(),
      vendor: z.string().max(200).nullable().optional(),
      receipt_url: z.string().url().nullable().optional(),
      status: z.enum(["pending", "approved", "rejected"]).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { id, ...updates } = data;
    const { error } = await supabase.from("expenses").update(updates).eq("id", id);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "expense.updated",
      targetTable: "expenses",
      targetId: id,
      metadata: updates,
    });

    return { ok: true };
  });

export const deleteExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("expenses").delete().eq("id", data.id);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "expense.deleted",
      targetTable: "expenses",
      targetId: data.id,
      metadata: {},
    });

    return { ok: true };
  });

// ============================================================
// PAYMENT PLANS
// ============================================================

export const createPaymentPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      patient_id: z.string().uuid(),
      total_amount: z.number().min(1).max(10_000_000),
      installment_count: z.number().int().min(1).max(60),
      frequency: z.enum(["weekly", "biweekly", "monthly"]).default("monthly"),
      description: z.string().max(500).nullable().optional(),
      start_date: z.string().optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const installmentAmount = Math.round((data.total_amount / data.installment_count) * 100) / 100;

    const startDate = data.start_date ?? new Date().toISOString().slice(0, 10);

    const { data: plan, error } = await supabase
      .from("payment_plans")
      .insert({
        patient_id: data.patient_id,
        total_amount: data.total_amount,
        paid_amount: 0,
        installment_count: data.installment_count,
        installment_amount: installmentAmount,
        frequency: data.frequency,
        next_due_date: startDate,
        status: "active",
        description: data.description ?? null,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    // Generate installment schedule
    const installments: Array<{
      payment_plan_id: string;
      installment_number: number;
      amount: number;
      due_date: string;
      status: string;
    }> = [];

    let dueDate = new Date(startDate);
    for (let i = 1; i <= data.installment_count; i++) {
      if (i > 1) {
        if (data.frequency === "weekly") dueDate.setDate(dueDate.getDate() + 7);
        else if (data.frequency === "biweekly") dueDate.setDate(dueDate.getDate() + 14);
        else dueDate.setMonth(dueDate.getMonth() + 1);
      }
      installments.push({
        payment_plan_id: plan.id,
        installment_number: i,
        amount: installmentAmount,
        due_date: dueDate.toISOString().slice(0, 10),
        status: "pending",
      });
    }

    const { error: instError } = await supabase.from("payment_plan_installments").insert(installments);
    if (instError) throw new Error(instError.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "payment_plan.created",
      targetTable: "payment_plans",
      targetId: plan.id,
      metadata: { total_amount: data.total_amount, installment_count: data.installment_count },
    });

    return { id: plan.id };
  });

export const payInstallment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      installment_id: z.string().uuid(),
      payment_method: z.string().max(60).default("cash"),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Get the installment
    const { data: inst, error: instErr } = await supabase
      .from("payment_plan_installments")
      .select("id, payment_plan_id, amount, status, installment_number")
      .eq("id", data.installment_id)
      .single();
    if (instErr) throw new Error(instErr.message);
    if (inst.status === "paid") throw new Error("Installment already paid");

    // Mark installment as paid
    const { error: updateErr } = await supabase
      .from("payment_plan_installments")
      .update({
        status: "paid",
        paid_date: new Date().toISOString().slice(0, 10),
      })
      .eq("id", data.installment_id);
    if (updateErr) throw new Error(updateErr.message);

    // Get patient_id from payment plan
    const { data: planRow } = await supabase
      .from("payment_plans")
      .select("patient_id")
      .eq("id", inst.payment_plan_id)
      .single();

    // Create invoice for this installment
    const { data: invoice, error: invErr } = await supabase
      .from("invoices")
      .insert({
        patient_id: planRow?.patient_id ?? "",
        amount: inst.amount,
        status: "paid",
        payment_method: data.payment_method,
        notes: `Installment #${inst.installment_number} for payment plan`,
        issued_by: userId,
      })
      .select("id")
      .single();
    if (invErr) throw new Error(invErr.message);

    // Link invoice to installment
    await supabase.from("payment_plan_installments").update({ invoice_id: invoice.id }).eq("id", data.installment_id);

    // Update payment plan paid_amount
    const { data: plan } = await supabase
      .from("payment_plans")
      .select("id, total_amount, paid_amount, installment_count")
      .eq("id", inst.payment_plan_id)
      .single();

    if (plan) {
      const newPaidAmount = plan.paid_amount + inst.amount;
      const allPaid = await supabase
        .from("payment_plan_installments")
        .select("status")
        .eq("payment_plan_id", plan.id)
        .eq("status", "paid");

      const isComplete = (allPaid.data ?? []).length >= plan.installment_count;
      const nextPending = await supabase
        .from("payment_plan_installments")
        .select("due_date")
        .eq("payment_plan_id", plan.id)
        .eq("status", "pending")
        .order("due_date")
        .limit(1);

      await supabase.from("payment_plans").update({
        paid_amount: newPaidAmount,
        status: isComplete ? "completed" : "active",
        next_due_date: nextPending.data?.[0]?.due_date ?? null,
      }).eq("id", plan.id);
    }

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "installment.paid",
      targetTable: "payment_plan_installments",
      targetId: data.installment_id,
      metadata: { amount: inst.amount, method: data.payment_method },
    });

    return { ok: true, invoice_id: invoice.id };
  });

// ============================================================
// INSURANCE CLAIMS
// ============================================================

export const createInsuranceClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      patient_id: z.string().uuid(),
      invoice_id: z.string().uuid().nullable().optional(),
      provider_name: z.string().min(1).max(200),
      policy_number: z.string().max(100).nullable().optional(),
      claim_amount: z.number().min(0).max(10_000_000),
      notes: z.string().max(500).nullable().optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: claim, error } = await supabase
      .from("insurance_claims")
      .insert({
        patient_id: data.patient_id,
        invoice_id: data.invoice_id ?? null,
        provider_name: data.provider_name,
        policy_number: data.policy_number ?? null,
        claim_amount: data.claim_amount,
        status: "submitted",
        notes: data.notes ?? null,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "insurance_claim.created",
      targetTable: "insurance_claims",
      targetId: claim.id,
      metadata: { provider: data.provider_name, amount: data.claim_amount },
    });

    return { id: claim.id };
  });

export const updateInsuranceClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["submitted", "under_review", "approved", "partially_approved", "rejected", "paid"]),
      approved_amount: z.number().nullable().optional(),
      notes: z.string().max(500).nullable().optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const isResolved = ["approved", "partially_approved", "rejected", "paid"].includes(data.status);
    const { error } = await supabase
      .from("insurance_claims")
      .update({
        status: data.status,
        approved_amount: data.approved_amount ?? null,
        notes: data.notes,
        resolved_date: isResolved ? new Date().toISOString().slice(0, 10) : null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    const { logActivity } = await import("./audit.server");
    await logActivity(supabase, {
      actorId: userId,
      action: "insurance_claim.updated",
      targetTable: "insurance_claims",
      targetId: data.id,
      metadata: { status: data.status },
    });

    return { ok: true };
  });
