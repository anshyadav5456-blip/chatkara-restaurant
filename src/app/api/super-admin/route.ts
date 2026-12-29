import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireRole } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/services/audit";

export async function GET() {
  try {
    await requireRole(["SUPER_ADMIN"]);
    const db = getDb();

    // Platform-level tenant overview (intentionally avoids exposing raw customer PII)
    const tenants = db
      .prepare(
        `SELECT r.id, r.name, r.slug, r.email, r.status, r.is_demo, r.created_at,
                p.name AS plan_name, p.code AS plan_code, p.price_monthly,
                s.status AS sub_status, s.current_period_end,
                (SELECT COUNT(*) FROM branches b WHERE b.restaurant_id = r.id) AS branch_count,
                (SELECT COUNT(*) FROM restaurant_tables t WHERE t.restaurant_id = r.id AND t.is_active = 1) AS table_count,
                (SELECT COUNT(*) FROM users u WHERE u.restaurant_id = r.id AND u.is_active = 1) AS staff_count,
                (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id) AS order_count
         FROM restaurants r
         LEFT JOIN subscriptions s ON s.restaurant_id = r.id
         LEFT JOIN plans p ON p.id = s.plan_id
         ORDER BY r.created_at DESC`
      )
      .all() as { price_monthly: number; sub_status: string; status: string; order_count: number; staff_count: number; branch_count: number }[];

    const plans = db.prepare(`SELECT * FROM plans ORDER BY price_monthly ASC`).all();

    const platformStats = {
      totalTenants: tenants.length,
      activeTenants: tenants.filter((t) => t.status === "ACTIVE").length,
      trialTenants: tenants.filter((t) => t.status === "TRIAL").length,
      suspendedTenants: tenants.filter((t) => t.status === "SUSPENDED").length,
      mrr: tenants.filter((t) => t.status === "ACTIVE").reduce((s, t) => s + Number(t.price_monthly || 0), 0),
      totalOrdersPlatform: tenants.reduce((s, t) => s + Number(t.order_count || 0), 0),
      totalBranchesPlatform: tenants.reduce((s, t) => s + Number(t.branch_count || 0), 0),
      totalStaffPlatform: tenants.reduce((s, t) => s + Number(t.staff_count || 0), 0),
      dbHealth: "OK (SQLite WAL)",
      uptimeSeconds: Math.floor(process.uptime()),
    };

    const auditLogs = db
      .prepare(`SELECT id, restaurant_id, actor_email, action, entity_type, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 30`)
      .all();

    return NextResponse.json({ tenants, plans, platformStats, auditLogs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole(["SUPER_ADMIN"]);
    const body = await req.json();
    const db = getDb();

    if (body.restaurantId && body.status) {
      if (!["ACTIVE", "TRIAL", "SUSPENDED"].includes(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      db.prepare(`UPDATE restaurants SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(body.status, String(body.restaurantId));
      writeAuditLog(db, {
        restaurantId: String(body.restaurantId),
        userId: admin.id,
        actorEmail: admin.email,
        action: `TENANT_STATUS_${body.status}`,
        entityType: "RESTAURANT",
        entityId: String(body.restaurantId),
      });
    }
    if (body.restaurantId && body.planCode) {
      const plan = db.prepare(`SELECT id FROM plans WHERE code = ?`).get(String(body.planCode)) as { id: string } | undefined;
      if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
      db.prepare(`UPDATE subscriptions SET plan_id = ?, status = 'ACTIVE', updated_at = datetime('now') WHERE restaurant_id = ?`).run(plan.id, String(body.restaurantId));
    }
    if (body.planId && body.maxBranches !== undefined) {
      db.prepare(`UPDATE plans SET max_branches = ?, max_tables = ?, max_staff = ?, price_monthly = ? WHERE id = ?`).run(
        Number(body.maxBranches), Number(body.maxTables), Number(body.maxStaff), Number(body.priceMonthly), String(body.planId)
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
