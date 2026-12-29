import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { emitRealtimeEvent } from "@/lib/realtime/bus";
import { createNotification } from "@/lib/services/audit";
import { transitionOrderStatus } from "@/lib/services/orders";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser();
    if (!["OWNER", "MANAGER", "CASHIER", "DELIVERY"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const db = getDb();

    const where = ["d.restaurant_id = ?"];
    const args: unknown[] = [user.restaurantId];
    if (branchId) {
      where.push("d.branch_id = ?");
      args.push(branchId);
    }
    if (user.role === "DELIVERY") {
      where.push("d.driver_id = ?");
      args.push(user.id);
    }

    const deliveries = db
      .prepare(
        `SELECT d.*, o.order_number, o.status AS order_status, o.total_amount, o.payment_status,
                o.payment_method, o.customer_name, o.created_at AS order_created_at,
                u.full_name AS driver_name, u.phone AS driver_phone, b.name AS branch_name
         FROM deliveries d
         JOIN orders o ON o.id = d.order_id
         JOIN branches b ON b.id = d.branch_id
         LEFT JOIN users u ON u.id = d.driver_id
         WHERE ${where.join(" AND ")}
         ORDER BY d.created_at DESC LIMIT 80`
      )
      .all(...args);

    const drivers = db
      .prepare(`SELECT id, full_name, phone, branch_id FROM users WHERE restaurant_id = ? AND role = 'DELIVERY' AND is_active = 1`)
      .all(user.restaurantId);

    const takeaways = db
      .prepare(
        `SELECT o.id, o.order_number, o.customer_name, o.customer_phone, o.status, o.payment_status,
                o.total_amount, o.created_at, b.name AS branch_name
         FROM orders o JOIN branches b ON b.id = o.branch_id
         WHERE o.restaurant_id = ? ${branchId ? "AND o.branch_id = ?" : ""} AND o.order_type = 'TAKEAWAY'
         ORDER BY o.created_at DESC LIMIT 40`
      )
      .all(...(branchId ? [user.restaurantId, branchId] : [user.restaurantId]));

    return NextResponse.json({ deliveries, drivers, takeaways });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser();
    if (!["OWNER", "MANAGER", "CASHIER", "DELIVERY"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const body = await req.json();
    const deliveryId = String(body.deliveryId || "");
    const driverId = body.driverId ? String(body.driverId) : undefined;
    const status = body.status ? String(body.status) : undefined;

    const db = getDb();
    const del = db
      .prepare(`SELECT * FROM deliveries WHERE id = ? AND restaurant_id = ?`)
      .get(deliveryId, user.restaurantId) as
      | { id: string; order_id: string; branch_id: string; driver_id: string | null }
      | undefined;
    if (!del) return NextResponse.json({ error: "Delivery not found" }, { status: 404 });

    if (user.role === "DELIVERY" && del.driver_id !== user.id) {
      return NextResponse.json({ error: "Forbidden: delivery assigned to another partner" }, { status: 403 });
    }

    withTransaction((tx) => {
      if (driverId && ["OWNER", "MANAGER", "CASHIER"].includes(user.role)) {
        tx.prepare(`UPDATE deliveries SET driver_id = ?, status = 'ASSIGNED', assigned_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`).run(driverId, del.id);
        createNotification(tx, {
          restaurantId: user.restaurantId,
          branchId: del.branch_id,
          targetUserId: driverId,
          category: "DELIVERY",
          title: "New Delivery Assigned",
          message: "You have been assigned an active delivery order.",
          severity: "INFO",
          linkUrl: "/delivery",
        });
      }
      if (status && ["UNASSIGNED", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"].includes(status)) {
        tx.prepare(
          `UPDATE deliveries SET status = ?,
           picked_up_at = CASE WHEN ? = 'OUT_FOR_DELIVERY' THEN datetime('now') ELSE picked_up_at END,
           delivered_at = CASE WHEN ? = 'DELIVERED' THEN datetime('now') ELSE delivered_at END,
           updated_at = datetime('now') WHERE id = ?`
        ).run(status, status, status, del.id);

        if (status === "OUT_FOR_DELIVERY" || status === "DELIVERED") {
          transitionOrderStatus(tx, {
            orderId: del.order_id,
            restaurantId: user.restaurantId,
            status: status === "OUT_FOR_DELIVERY" ? "OUT_FOR_DELIVERY" : "DELIVERED",
            actorUserId: user.id,
            actorName: user.fullName,
          });
        }
      }
    });

    emitRealtimeEvent({
      type: "delivery.updated",
      restaurantId: user.restaurantId,
      branchId: del.branch_id,
      payload: { deliveryId: del.id, driverId, status },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
