import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { handleApiError, requireRole } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/services/audit";
import { generateId } from "@/lib/utils";
import { getSupabaseStatus } from "@/lib/supabase/client";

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
    const billingInvoices = db
      .prepare(
        `SELECT bi.*, r.name AS restaurant_name
         FROM billing_invoices bi
         JOIN restaurants r ON r.id = bi.restaurant_id
         ORDER BY bi.created_at DESC LIMIT 30`
      )
      .all();
    const errorLogs = db
      .prepare(`SELECT * FROM error_logs ORDER BY created_at DESC LIMIT 30`)
      .all();
    const supportTickets = db
      .prepare(
        `SELECT st.*, r.name AS restaurant_name
         FROM support_tickets st
         LEFT JOIN restaurants r ON r.id = st.restaurant_id
         ORDER BY st.created_at DESC LIMIT 30`
      )
      .all();

    const dbMode = getSupabaseStatus();
    const platformStats = {
      totalTenants: tenants.length,
      activeTenants: tenants.filter((t) => t.status === "ACTIVE").length,
      trialTenants: tenants.filter((t) => t.status === "TRIAL").length,
      suspendedTenants: tenants.filter((t) => t.status === "SUSPENDED").length,
      mrr: tenants.filter((t) => t.status === "ACTIVE").reduce((s, t) => s + Number(t.price_monthly || 0), 0),
      totalOrdersPlatform: tenants.reduce((s, t) => s + Number(t.order_count || 0), 0),
      totalBranchesPlatform: tenants.reduce((s, t) => s + Number(t.branch_count || 0), 0),
      totalStaffPlatform: tenants.reduce((s, t) => s + Number(t.staff_count || 0), 0),
      openTickets: (supportTickets as { status: string }[]).filter((t) => t.status === "OPEN").length,
      unresolvedErrors: (errorLogs as { resolved: number }[]).filter((e) => !e.resolved).length,
      dbHealth: `OK (${dbMode.mode})`,
      uptimeSeconds: Math.floor(process.uptime()),
    };

    const auditLogs = db
      .prepare(`SELECT id, restaurant_id, actor_email, action, entity_type, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 30`)
      .all();

    return NextResponse.json({ tenants, plans, billingInvoices, errorLogs, supportTickets, platformStats, auditLogs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["SUPER_ADMIN"]);
    const body = await req.json();
    const name = String(body.name || "").trim();
    const ownerName = String(body.ownerName || "").trim();
    const ownerEmail = String(body.ownerEmail || "").trim().toLowerCase();
    const ownerPassword = String(body.ownerPassword || "");
    const city = String(body.city || "Mumbai").trim();
    const planCode = String(body.planCode || "STANDARD").toUpperCase();

    if (!name || !ownerName || !ownerEmail || ownerPassword.length < 8) {
      return NextResponse.json(
        { error: "Restaurant name, owner name, email, and 8+ char password are required." },
        { status: 400 }
      );
    }

    const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "restaurant";
    const result = withTransaction((tx) => {
      const dupEmail = tx.prepare(`SELECT id FROM users WHERE lower(email) = ?`).get(ownerEmail);
      if (dupEmail) throw new Error("An account with this owner email already exists.");
      const plan = tx.prepare(`SELECT id, price_monthly FROM plans WHERE code = ?`).get(planCode) as { id: string; price_monthly: number } | undefined;
      if (!plan) throw new Error("Invalid subscription plan code.");

      const slugExists = tx.prepare(`SELECT id FROM restaurants WHERE slug = ?`).get(baseSlug);
      const slug = slugExists ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
      const restId = generateId("rest");
      const branchId = generateId("br");
      const ownerId = generateId("usr");
      const subId = generateId("sub");
      const startIso = new Date().toISOString();
      const endIso = new Date(Date.now() + 14 * 86400000).toISOString();

      tx.prepare(
        `INSERT INTO restaurants (id, slug, name, legal_name, email, status, is_demo)
         VALUES (?, ?, ?, ?, ?, 'TRIAL', 0)`
      ).run(restId, slug, name, `${name} Hospitality`, ownerEmail);

      tx.prepare(
        `INSERT INTO branches (id, restaurant_id, code, name, address, city, is_active, is_flagship)
         VALUES (?, ?, 'MAIN', ?, ?, ?, 1, 1)`
      ).run(branchId, restId, `${name} — Main`, String(body.address || city), city);

      tx.prepare(
        `INSERT INTO restaurant_settings (id, restaurant_id, require_online_prepayment, allow_pay_at_counter, demo_payments_enabled, upi_id, opening_hours)
         VALUES (?, ?, 1, 1, 0, ?, '10:00 - 23:30')`
      ).run(generateId("set"), restId, `${slug}@upi`);

      tx.prepare(
        `INSERT INTO users (id, restaurant_id, branch_id, email, password_hash, full_name, role, job_title, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 'OWNER', 'Restaurant Owner', 1)`
      ).run(ownerId, restId, branchId, ownerEmail, hashPassword(ownerPassword), ownerName);

      tx.prepare(
        `INSERT INTO subscriptions (id, restaurant_id, plan_id, status, current_period_start, current_period_end, billing_email)
         VALUES (?, ?, ?, 'TRIAL', ?, ?, ?)`
      ).run(subId, restId, plan.id, startIso, endIso, ownerEmail);

      tx.prepare(
        `INSERT INTO billing_invoices (id, restaurant_id, subscription_id, invoice_number, amount, status, period_start, period_end)
         VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?)`
      ).run(generateId("inv"), restId, subId, `VLX-${Date.now().toString().slice(-6)}`, plan.price_monthly, startIso, endIso);

      writeAuditLog(tx, {
        restaurantId: restId,
        userId: admin.id,
        actorEmail: admin.email,
        action: "TENANT_ONBOARDED",
        entityType: "RESTAURANT",
        entityId: restId,
        details: { name, slug, planCode, ownerEmail },
      });

      return { restaurantId: restId, slug, ownerEmail, branchId };
    });

    return NextResponse.json({ ok: true, tenant: result }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not onboard restaurant" },
      { status: 400 }
    );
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
      writeAuditLog(db, {
        restaurantId: String(body.restaurantId),
        userId: admin.id,
        actorEmail: admin.email,
        action: "SUBSCRIPTION_PLAN_CHANGED",
        entityType: "SUBSCRIPTION",
        entityId: String(body.restaurantId),
        details: { planCode: body.planCode },
      });
    }
    if (body.restaurantId && body.extendDays) {
      const days = Math.min(365, Math.max(1, Number(body.extendDays)));
      db.prepare(
        `UPDATE subscriptions SET current_period_end = datetime(COALESCE(current_period_end, datetime('now')), '+' || ? || ' days'), updated_at = datetime('now') WHERE restaurant_id = ?`
      ).run(days, String(body.restaurantId));
    }
    if (body.resolveErrorId) {
      db.prepare(`UPDATE error_logs SET resolved = 1 WHERE id = ?`).run(String(body.resolveErrorId));
    }
    if (body.ticketId && body.ticketStatus) {
      if (!["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].includes(body.ticketStatus)) {
        return NextResponse.json({ error: "Invalid ticket status" }, { status: 400 });
      }
      db.prepare(`UPDATE support_tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(body.ticketStatus, String(body.ticketId));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
