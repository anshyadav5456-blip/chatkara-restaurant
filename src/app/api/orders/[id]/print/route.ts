import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { generateId } from "@/lib/utils";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("printing:use");
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const printType = body.printType === "RECEIPT" ? "RECEIPT" : "KOT";
    const db = getDb();

    const order = db
      .prepare(`SELECT id, branch_id FROM orders WHERE id = ? AND restaurant_id = ?`)
      .get(id, user.restaurantId) as { id: string; branch_id: string } | undefined;
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const prevCount = db
      .prepare(`SELECT COUNT(*) AS c FROM print_logs WHERE order_id = ? AND print_type = ?`)
      .get(order.id, printType) as { c: number };

    const logId = generateId("pl");
    db.prepare(
      `INSERT INTO print_logs (id, restaurant_id, branch_id, order_id, print_type, reprint, printed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(logId, user.restaurantId, order.branch_id, order.id, printType, prevCount.c > 0 ? 1 : 0, user.id);

    return NextResponse.json({ ok: true, id: logId, reprint: prevCount.c > 0 });
  } catch (err) {
    return handleApiError(err);
  }
}
