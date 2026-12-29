import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { staffCreateSchema } from "@/lib/validators/schemas";
import { generateId } from "@/lib/utils";
import { writeAuditLog } from "@/lib/services/audit";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("staff:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const db = getDb();

    const staff = db
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.designation, u.hourly_rate,
                u.is_active, u.branch_id, u.last_login_at, u.created_at, b.name AS branch_name
         FROM users u
         LEFT JOIN branches b ON b.id = u.branch_id
         WHERE u.restaurant_id = ? ${branchId ? "AND u.branch_id = ?" : ""}
         ORDER BY u.role ASC, u.full_name ASC`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    const attendance = db
      .prepare(
        `SELECT a.*, u.full_name, u.role FROM attendance a
         JOIN users u ON u.id = a.user_id
         WHERE a.restaurant_id = ? ${branchId ? "AND a.branch_id = ?" : ""}
         ORDER BY a.work_date DESC, a.clock_in DESC LIMIT 60`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    const shifts = db
      .prepare(
        `SELECT s.*, u.full_name, u.role FROM shifts s
         JOIN users u ON u.id = s.user_id
         WHERE s.restaurant_id = ? ${branchId ? "AND s.branch_id = ?" : ""}
         ORDER BY s.day_of_week ASC, s.start_time ASC`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    const leaves = db
      .prepare(
        `SELECT l.*, u.full_name, u.role, rv.full_name AS reviewer_name
         FROM leave_requests l
         JOIN users u ON u.id = l.user_id
         LEFT JOIN users rv ON rv.id = l.reviewed_by
         WHERE l.restaurant_id = ? ${branchId ? "AND l.branch_id = ?" : ""}
         ORDER BY l.created_at DESC`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    return NextResponse.json({ staff, attendance, shifts, leaves });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("staff:manage");
    const body = await req.json();
    const parsed = staffCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid staff data" }, { status: 400 });
    }
    const d = parsed.data;
    const branchId = resolveScopedBranchId(user, d.branchId, false);
    const db = getDb();

    const limitRow = db
      .prepare(
        `SELECT p.max_staff, (SELECT COUNT(*) FROM users WHERE restaurant_id = ? AND is_active = 1) AS used
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.restaurant_id = ?`
      )
      .get(user.restaurantId, user.restaurantId) as { max_staff: number; used: number } | undefined;
    if (limitRow && limitRow.used >= limitRow.max_staff) {
      return NextResponse.json({ error: `Plan staff limit reached (${limitRow.max_staff}).` }, { status: 403 });
    }

    const id = generateId("usr");
    db.prepare(
      `INSERT INTO users (id, restaurant_id, branch_id, email, password_hash, full_name, phone, role, designation, hourly_rate, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(id, user.restaurantId, branchId, d.email.trim().toLowerCase(), hashPassword(d.password), d.fullName.trim(), d.phone || null, d.role, d.designation || d.role, d.hourlyRate);

    writeAuditLog(db, {
      restaurantId: user.restaurantId, branchId, userId: user.id, actorEmail: user.email,
      action: "STAFF_CREATED", entityType: "USER", entityId: id, details: { email: d.email, role: d.role },
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser("staff:manage");
    const body = await req.json();
    const staffId = String(body.staffId || "");
    const db = getDb();
    db.prepare(
      `UPDATE users SET is_active = COALESCE(?, is_active), role = COALESCE(?, role),
       designation = COALESCE(?, designation), hourly_rate = COALESCE(?, hourly_rate), updated_at = datetime('now')
       WHERE id = ? AND restaurant_id = ? AND id != ?`
    ).run(
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : null,
      body.role ?? null,
      body.designation ?? null,
      body.hourlyRate !== undefined ? Number(body.hourlyRate) : null,
      staffId,
      user.restaurantId,
      user.id
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
