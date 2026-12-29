import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { TABLE_STATUSES } from "@/lib/constants";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("tables:view");
    const { id } = await context.params;
    const db = getDb();
    const table = db.prepare(`SELECT * FROM restaurant_tables WHERE id = ? AND restaurant_id = ?`).get(id, user.restaurantId);
    if (!table) return NextResponse.json({ error: "Table not found" }, { status: 404 });
    const history = db
      .prepare(`SELECT id, order_number, total_amount, status, payment_status, created_at FROM orders WHERE table_id = ? AND restaurant_id = ? ORDER BY created_at DESC LIMIT 20`)
      .all(id, user.restaurantId);
    return NextResponse.json({ table, history });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("tables:manage");
    const { id } = await context.params;
    const body = await req.json();
    const db = getDb();

    const existing = db
      .prepare(`SELECT id, branch_id FROM restaurant_tables WHERE id = ? AND restaurant_id = ?`)
      .get(id, user.restaurantId) as { id: string; branch_id: string } | undefined;
    if (!existing) return NextResponse.json({ error: "Table not found" }, { status: 404 });

    if (body.status && !TABLE_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "Invalid table status" }, { status: 400 });
    }

    let nextQrToken: string | undefined;
    if (body.regenerateQr) {
      const crypto = await import("crypto");
      nextQrToken = `chk-${existing.branch_id.slice(-4)}-${crypto.randomBytes(5).toString("hex")}`;
    }

    db.prepare(
      `UPDATE restaurant_tables
       SET table_number = COALESCE(?, table_number),
           label = COALESCE(?, label),
           section = COALESCE(?, section),
           capacity = COALESCE(?, capacity),
           status = COALESCE(?, status),
           is_active = COALESCE(?, is_active),
           qr_token = COALESCE(?, qr_token),
           updated_at = datetime('now')
       WHERE id = ? AND restaurant_id = ?`
    ).run(
      body.tableNumber ? String(body.tableNumber).trim() : null,
      body.label ? String(body.label).trim() : null,
      body.section ? String(body.section).trim() : null,
      body.capacity !== undefined ? Number(body.capacity) : null,
      body.status ?? null,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : null,
      nextQrToken ?? null,
      id,
      user.restaurantId
    );

    emitRealtimeEvent({
      type: "table.updated",
      restaurantId: user.restaurantId,
      branchId: existing.branch_id,
      payload: { tableId: id, status: body.status, qrRegenerated: Boolean(nextQrToken) },
    });

    return NextResponse.json({ ok: true, qrToken: nextQrToken });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("tables:manage");
    const { id } = await context.params;
    const db = getDb();
    db.prepare(`UPDATE restaurant_tables SET is_active = 0, updated_at = datetime('now') WHERE id = ? AND restaurant_id = ?`).run(
      id,
      user.restaurantId
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
