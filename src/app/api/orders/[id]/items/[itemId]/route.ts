import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const user = await requireTenantUser("kds:update");
    const { id, itemId } = await context.params;
    const body = await req.json();
    const prepStatus = String(body.prepStatus || "");
    if (!["PENDING", "PREPARING", "READY"].includes(prepStatus)) {
      return NextResponse.json({ error: "Invalid item prepStatus" }, { status: 400 });
    }

    const db = getDb();
    const order = db
      .prepare(`SELECT id, order_number, tracking_token, branch_id FROM orders WHERE id = ? AND restaurant_id = ?`)
      .get(id, user.restaurantId) as { id: string; order_number: string; tracking_token: string; branch_id: string } | undefined;
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    db.prepare(`UPDATE order_items SET prep_status = ? WHERE id = ? AND order_id = ?`).run(
      prepStatus,
      itemId,
      order.id
    );

    emitRealtimeEvent({
      type: "order.item_updated",
      restaurantId: user.restaurantId,
      branchId: order.branch_id,
      orderNumber: order.order_number,
      trackingToken: order.tracking_token,
      payload: { orderId: order.id, itemId, prepStatus },
    });

    return NextResponse.json({ ok: true, itemId, prepStatus });
  } catch (err) {
    return handleApiError(err);
  }
}
