import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { expenseSchema } from "@/lib/validators/schemas";
import { generateId } from "@/lib/utils";
import { getAnalyticsReport } from "@/lib/services/analytics";
import { writeAuditLog } from "@/lib/services/audit";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("expenses:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const preset = req.nextUrl.searchParams.get("preset") || "30d";
    const db = getDb();

    const expenses = db
      .prepare(
        `SELECT e.*, b.name AS branch_name, u.full_name AS created_by_name
         FROM expenses e
         JOIN branches b ON b.id = e.branch_id
         LEFT JOIN users u ON u.id = e.created_by
         WHERE e.restaurant_id = ? ${branchId ? "AND e.branch_id = ?" : ""}
         ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 120`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    const pnl = getAnalyticsReport(db, user.restaurantId, branchId, preset);
    return NextResponse.json({ expenses, pnl: pnl.kpis, expenseBreakdown: pnl.charts.expenseBreakdown });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("expenses:manage");
    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid expense" }, { status: 400 });
    }
    const branchId = resolveScopedBranchId(user, parsed.data.branchId, false);
    if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });

    const db = getDb();
    const id = generateId("exp");
    db.prepare(
      `INSERT INTO expenses (id, restaurant_id, branch_id, category, title, amount, expense_date, payment_method, vendor, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id, user.restaurantId, branchId, parsed.data.category, parsed.data.title.trim(),
      parsed.data.amount, parsed.data.expenseDate, parsed.data.paymentMethod,
      parsed.data.vendor || null, parsed.data.notes || null, user.id
    );
    db.prepare(
      `INSERT INTO transactions (id, restaurant_id, branch_id, txn_type, amount, method, description)
       VALUES (?, ?, ?, 'EXPENSE', ?, ?, ?)`
    ).run(generateId("txn"), user.restaurantId, branchId, -parsed.data.amount, parsed.data.paymentMethod, parsed.data.title.trim());

    writeAuditLog(db, {
      restaurantId: user.restaurantId, branchId, userId: user.id, actorEmail: user.email,
      action: "EXPENSE_RECORDED", entityType: "EXPENSE", entityId: id,
      details: { category: parsed.data.category, amount: parsed.data.amount, title: parsed.data.title },
    });

    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
