import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { reservationUpdateSchema } from "@/lib/validators/schemas";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("reservations:manage");
    const { id } = await context.params;
    const body = await req.json();
    const parsed = reservationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
    }

    const db = getDb();
    const res = db
      .prepare(`SELECT * FROM reservations WHERE id = ? AND restaurant_id = ?`)
      .get(id, user.restaurantId) as
      | { id: string; branch_id: string; table_id: string | null; reservation_date: string; reservation_time: string }
      | undefined;
    if (!res) return NextResponse.json({ error: "Reservation not found" }, { status: 404 });

    const nextTableId = parsed.data.tableId !== undefined ? parsed.data.tableId : res.table_id;
    const nextDate = parsed.data.reservationDate ?? res.reservation_date;
    const nextTime = parsed.data.reservationTime ?? res.reservation_time;

    // Prevent overlapping double-booking of the exact same table & slot
    if (nextTableId && (!parsed.data.status || ["CONFIRMED", "SEATED"].includes(parsed.data.status))) {
      const clash = db
        .prepare(
          `SELECT reservation_code FROM reservations
           WHERE table_id = ? AND reservation_date = ? AND reservation_time = ? AND id != ? AND status IN ('CONFIRMED','SEATED')`
        )
        .get(nextTableId, nextDate, nextTime, id) as { reservation_code: string } | undefined;
      if (clash) {
        return NextResponse.json(
          { error: `Table already reserved at ${nextTime} by booking ${clash.reservation_code}.` },
          { status: 409 }
        );
      }
    }

    db.prepare(
      `UPDATE reservations
       SET status = COALESCE(?, status), table_id = ?, reservation_date = ?, reservation_time = ?,
           party_size = COALESCE(?, party_size), handled_by = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(parsed.data.status ?? null, nextTableId, nextDate, nextTime, parsed.data.partySize ?? null, user.id, id);

    // Sync table occupancy status
    if (nextTableId && parsed.data.status) {
      if (parsed.data.status === "CONFIRMED") {
        db.prepare(`UPDATE restaurant_tables SET status = 'RESERVED', updated_at = datetime('now') WHERE id = ? AND status = 'AVAILABLE'`).run(nextTableId);
      } else if (parsed.data.status === "SEATED") {
        db.prepare(`UPDATE restaurant_tables SET status = 'OCCUPIED', updated_at = datetime('now') WHERE id = ?`).run(nextTableId);
      } else if (["COMPLETED", "CANCELLED", "NO_SHOW"].includes(parsed.data.status)) {
        db.prepare(`UPDATE restaurant_tables SET status = 'AVAILABLE', updated_at = datetime('now') WHERE id = ? AND status = 'RESERVED'`).run(nextTableId);
      }
    }

    emitRealtimeEvent({
      type: "reservation.updated",
      restaurantId: user.restaurantId,
      branchId: res.branch_id,
      payload: { id, status: parsed.data.status, tableId: nextTableId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
