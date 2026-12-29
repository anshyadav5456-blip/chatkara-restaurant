import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { branchSchema } from "@/lib/validators/schemas";
import { generateId } from "@/lib/utils";
import { getAnalyticsReport } from "@/lib/services/analytics";

export async function GET() {
  try {
    const user = await requireTenantUser("dashboard:view");
    const db = getDb();
    const branches = db
      .prepare(
        `SELECT b.*,
                (SELECT COUNT(*) FROM restaurant_tables t WHERE t.branch_id = b.id AND t.is_active = 1) AS table_count,
                (SELECT COUNT(*) FROM users u WHERE u.branch_id = b.id AND u.is_active = 1) AS staff_count
         FROM branches b WHERE b.restaurant_id = ? ORDER BY b.is_flagship DESC, b.created_at ASC`
      )
      .all(user.restaurantId);
    const analytics = getAnalyticsReport(db, user.restaurantId, null, "30d");
    return NextResponse.json({ branches, comparison: analytics.charts.branchComparison });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("branches:manage");
    const body = await req.json();
    const parsed = branchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid branch" }, { status: 400 });
    }
    const db = getDb();
    const limitRow = db
      .prepare(
        `SELECT p.max_branches, (SELECT COUNT(*) FROM branches WHERE restaurant_id = ?) AS used
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.restaurant_id = ?`
      )
      .get(user.restaurantId, user.restaurantId) as { max_branches: number; used: number } | undefined;
    if (limitRow && limitRow.used >= limitRow.max_branches) {
      return NextResponse.json({ error: `Plan branch limit reached (${limitRow.max_branches}). Upgrade plan to add branches.` }, { status: 403 });
    }

    const id = generateId("br");
    db.prepare(
      `INSERT INTO branches (id, restaurant_id, code, name, address, city, state, pincode, phone, opening_hours, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(id, user.restaurantId, parsed.data.code.toUpperCase(), parsed.data.name, parsed.data.address, parsed.data.city, parsed.data.state, parsed.data.pincode || null, parsed.data.phone || null, parsed.data.openingHours);
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser("branches:manage");
    const body = await req.json();
    const id = String(body.id || "");
    getDb()
      .prepare(
        `UPDATE branches SET name = COALESCE(?, name), address = COALESCE(?, address), phone = COALESCE(?, phone),
         opening_hours = COALESCE(?, opening_hours), is_active = COALESCE(?, is_active), updated_at = datetime('now')
         WHERE id = ? AND restaurant_id = ?`
      )
      .run(body.name ?? null, body.address ?? null, body.phone ?? null, body.openingHours ?? null, body.isActive !== undefined ? (body.isActive ? 1 : 0) : null, id, user.restaurantId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
