import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { reservationCreateSchema } from "@/lib/validators/schemas";
import { generateId } from "@/lib/utils";
import { createNotification } from "@/lib/services/audit";
import { emitRealtimeEvent } from "@/lib/realtime/bus";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const phone = req.nextUrl.searchParams.get("phone");
  const db = getDb();

  if (code) {
    const res = db
      .prepare(
        `SELECT r.reservation_code, r.customer_name, r.party_size, r.reservation_date, r.reservation_time,
                r.status, r.special_requests, b.name AS branch_name, t.table_number
         FROM reservations r
         JOIN branches b ON b.id = r.branch_id
         LEFT JOIN restaurant_tables t ON t.id = r.table_id
         WHERE upper(r.reservation_code) = upper(?) ${phone ? "AND r.customer_phone = ?" : ""}`
      )
      .get(...(phone ? [code, phone] : [code]));
    if (!res) return NextResponse.json({ error: "Reservation not found" }, { status: 404 });
    return NextResponse.json({ reservation: res });
  }

  // Return available branches & slots for booking UI
  const rest = db.prepare(`SELECT id, name FROM restaurants WHERE slug = 'chatkara' LIMIT 1`).get() as { id: string; name: string } | undefined;
  if (!rest) return NextResponse.json({ branches: [], slots: [] });
  const branches = db.prepare(`SELECT id, name, city, address, opening_hours FROM branches WHERE restaurant_id = ? AND is_active = 1`).all(rest.id);
  const date = req.nextUrl.searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const branchId = req.nextUrl.searchParams.get("branchId") || (branches[0] as { id: string } | undefined)?.id;

  const totalTables = db
    .prepare(`SELECT COUNT(*) AS c FROM restaurant_tables WHERE branch_id = ? AND is_active = 1`)
    .get(branchId) as { c: number };

  const slots = ["12:00", "12:30", "13:00", "13:30", "14:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"].map((time) => {
    const booked = db
      .prepare(
        `SELECT COUNT(*) AS c FROM reservations
         WHERE branch_id = ? AND reservation_date = ? AND reservation_time = ? AND status IN ('PENDING','CONFIRMED','SEATED')`
      )
      .get(branchId, date, time) as { c: number };
    const remaining = Math.max(0, totalTables.c - booked.c);
    return { time, remaining, available: remaining > 0 };
  });

  return NextResponse.json({ restaurant: rest, branches, slots });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = reservationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid reservation details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = getDb();
    let restaurantId = d.restaurantId;
    if (!restaurantId) {
      const rest = db.prepare(`SELECT id FROM restaurants WHERE slug = 'chatkara' LIMIT 1`).get() as { id: string } | undefined;
      restaurantId = rest?.id;
    }
    let branchId = d.branchId;
    if (!branchId && restaurantId) {
      const br = db.prepare(`SELECT id FROM branches WHERE restaurant_id = ? AND is_active = 1 ORDER BY is_flagship DESC LIMIT 1`).get(restaurantId) as { id: string } | undefined;
      branchId = br?.id;
    }
    if (!restaurantId || !branchId) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }

    // Check overlap capacity
    const totalTables = db
      .prepare(`SELECT COUNT(*) AS c FROM restaurant_tables WHERE branch_id = ? AND is_active = 1`)
      .get(branchId) as { c: number };
    const booked = db
      .prepare(
        `SELECT COUNT(*) AS c FROM reservations
         WHERE branch_id = ? AND reservation_date = ? AND reservation_time = ? AND status IN ('PENDING','CONFIRMED','SEATED')`
      )
      .get(branchId, d.reservationDate, d.reservationTime) as { c: number };
    if (booked.c >= Math.max(1, totalTables.c)) {
      return NextResponse.json({ error: "This time slot is fully booked. Please select another time." }, { status: 409 });
    }

    const code = `RES-${Math.floor(1000 + Math.random() * 9000)}`;
    const id = generateId("res");
    db.prepare(
      `INSERT INTO reservations (id, reservation_code, restaurant_id, branch_id, customer_name, customer_phone, customer_email, party_size, reservation_date, reservation_time, special_requests, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`
    ).run(id, code, restaurantId, branchId, d.customerName.trim(), d.customerPhone.trim(), d.customerEmail || null, d.partySize, d.reservationDate, d.reservationTime, d.specialRequests || null);

    createNotification(db, {
      restaurantId,
      branchId,
      targetRole: "MANAGER",
      category: "RESERVATION",
      title: `New Reservation ${code}`,
      message: `${d.customerName} • ${d.partySize} guests on ${d.reservationDate} at ${d.reservationTime}.`,
      severity: "INFO",
      linkUrl: "/dashboard/reservations",
    });

    emitRealtimeEvent({
      type: "reservation.updated",
      restaurantId,
      branchId,
      payload: { id, code, status: "PENDING" },
    });

    return NextResponse.json({ ok: true, id, reservationCode: code, status: "PENDING" }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create reservation" },
      { status: 500 }
    );
  }
}
