import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  handleApiError,
  requireTenantUser,
  resolveScopedBranchId,
} from "@/lib/auth/rbac";
import { tableSchema } from "@/lib/validators/schemas";
import { generateId, generateToken } from "@/lib/utils";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("tables:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), false);
    const db = getDb();

    const includeDisabled = req.nextUrl.searchParams.get("includeDisabled") === "1";
    const tables = db
      .prepare(
        `SELECT t.*, b.name AS branch_name, b.code AS branch_code,
                (SELECT o.order_number FROM orders o WHERE o.table_id = t.id AND o.status NOT IN ('COMPLETED','CANCELLED') ORDER BY o.created_at DESC LIMIT 1) AS active_order_number,
                (SELECT o.total_amount FROM orders o WHERE o.table_id = t.id AND o.status NOT IN ('COMPLETED','CANCELLED') ORDER BY o.created_at DESC LIMIT 1) AS active_order_amount,
                (SELECT o.status FROM orders o WHERE o.table_id = t.id AND o.status NOT IN ('COMPLETED','CANCELLED') ORDER BY o.created_at DESC LIMIT 1) AS active_order_status,
                (SELECT r.customer_name || ' (' || r.reservation_time || ')' FROM reservations r WHERE r.table_id = t.id AND r.reservation_date = date('now', '+330 minutes') AND r.status IN ('CONFIRMED','SEATED') LIMIT 1) AS reservation_label
         FROM restaurant_tables t
         JOIN branches b ON b.id = t.branch_id
         WHERE t.restaurant_id = ? ${branchId ? "AND t.branch_id = ?" : ""} ${includeDisabled ? "" : "AND t.is_active = 1"}
         ORDER BY t.is_active DESC, t.table_number ASC`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    return NextResponse.json({ tables, branchId });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("tables:manage");
    const body = await req.json();
    const parsed = tableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid table data" }, { status: 400 });
    }
    const branchId = resolveScopedBranchId(user, parsed.data.branchId, false);
    if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });

    const db = getDb();
    // Enforce SaaS plan table limit
    const limitRow = db
      .prepare(
        `SELECT p.max_tables, (SELECT COUNT(*) FROM restaurant_tables WHERE restaurant_id = ? AND is_active = 1) AS used
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.restaurant_id = ?`
      )
      .get(user.restaurantId, user.restaurantId) as { max_tables: number; used: number } | undefined;
    if (limitRow && limitRow.used >= limitRow.max_tables) {
      return NextResponse.json(
        { error: `Plan limit reached (${limitRow.max_tables} tables). Upgrade subscription to add more.` },
        { status: 403 }
      );
    }

    const id = generateId("tbl");
    const qrToken = `chk-${branchId.slice(-4)}-t${parsed.data.tableNumber.toLowerCase()}-${generateToken(5)}`;
    db.prepare(
      `INSERT INTO restaurant_tables (id, restaurant_id, branch_id, table_number, label, section, capacity, qr_token, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      user.restaurantId,
      branchId,
      parsed.data.tableNumber.trim(),
      parsed.data.label.trim(),
      parsed.data.section.trim(),
      parsed.data.capacity,
      qrToken,
      parsed.data.status ?? "AVAILABLE"
    );

    emitRealtimeEvent({
      type: "table.updated",
      restaurantId: user.restaurantId,
      branchId,
      payload: { tableId: id, status: parsed.data.status ?? "AVAILABLE" },
    });

    return NextResponse.json({ ok: true, id, qrToken }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
