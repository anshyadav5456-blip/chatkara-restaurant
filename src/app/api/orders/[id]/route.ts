import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import {
  handleApiError,
  requireTenantUser,
  resolveScopedBranchId,
} from "@/lib/auth/rbac";
import { updateOrderStatusSchema } from "@/lib/validators/schemas";
import { transitionOrderStatus } from "@/lib/services/orders";
import { writeAuditLog } from "@/lib/services/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("orders:view");
    const { id } = await context.params;
    const db = getDb();
    const order = db
      .prepare(
        `SELECT o.*, t.table_number, b.name AS branch_name, b.address AS branch_address, b.city AS branch_city,
                r.name AS restaurant_name, r.gstin, r.phone AS restaurant_phone, r.fssai_license
         FROM orders o
         JOIN restaurants r ON r.id = o.restaurant_id
         JOIN branches b ON b.id = o.branch_id
         LEFT JOIN restaurant_tables t ON t.id = o.table_id
         WHERE o.id = ? AND o.restaurant_id = ?`
      )
      .get(id, user.restaurantId);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(id);
    const events = db.prepare(`SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at ASC`).all(id);
    const payment = db.prepare(`SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1`).get(id);
    return NextResponse.json({ order, items, events, payment });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser();
    const canUpdate =
      ["OWNER", "MANAGER", "CASHIER", "KITCHEN", "DELIVERY"].includes(user.role);
    if (!canUpdate) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
    }

    if (parsed.data.status === "CANCELLED" && !["OWNER", "MANAGER", "CASHIER"].includes(user.role)) {
      return NextResponse.json({ error: "Only authorized staff can cancel orders." }, { status: 403 });
    }

    const scopedBranch = user.role === "OWNER" ? null : resolveScopedBranchId(user, null, false);
    const result = withTransaction((tx) => {
      const updated = transitionOrderStatus(tx, {
        orderId: id,
        restaurantId: user.restaurantId,
        branchId: scopedBranch,
        status: parsed.data.status,
        priority: parsed.data.priority,
        waiterName: parsed.data.waiterName,
        cancelReason: parsed.data.cancelReason,
        rejectReason: parsed.data.rejectReason,
        actorUserId: user.id,
        actorName: user.fullName,
      });
      writeAuditLog(tx, {
        restaurantId: user.restaurantId,
        branchId: scopedBranch,
        userId: user.id,
        actorEmail: user.email,
        action: parsed.data.status === "CANCELLED" ? "ORDER_CANCELLED" : "ORDER_UPDATED",
        entityType: "ORDER",
        entityId: id,
        details: parsed.data,
      });
      return updated;
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("already collected") || msg.includes("already been marked SERVED") || msg.includes("payment has not been verified")) {
      return NextResponse.json({ error: msg }, { status: 409 });
    }
    return handleApiError(err);
  }
}
