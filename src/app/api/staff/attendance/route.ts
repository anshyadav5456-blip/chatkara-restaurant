import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { generateId, roundMoney } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("attendance:self");
    const body = await req.json();
    const action = body.action === "CLOCK_OUT" ? "CLOCK_OUT" : "CLOCK_IN";
    const targetUserId = body.userId && ["OWNER", "MANAGER"].includes(user.role) ? String(body.userId) : user.id;
    const db = getDb();
    const today = new Date().toISOString().slice(0, 10);

    const open = db
      .prepare(`SELECT * FROM attendance WHERE user_id = ? AND restaurant_id = ? AND clock_out IS NULL ORDER BY clock_in DESC LIMIT 1`)
      .get(targetUserId, user.restaurantId) as { id: string; clock_in: string } | undefined;

    if (action === "CLOCK_IN") {
      if (open) return NextResponse.json({ error: "Already clocked in." }, { status: 409 });
      const branchId = user.activeBranchId || user.branchId;
      if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });
      const id = generateId("att");
      db.prepare(
        `INSERT INTO attendance (id, restaurant_id, branch_id, user_id, work_date, clock_in, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, 'PRESENT', ?)`
      ).run(id, user.restaurantId, branchId, targetUserId, today, new Date().toISOString(), body.notes || null);
      return NextResponse.json({ ok: true, id, action: "CLOCK_IN" }, { status: 201 });
    } else {
      if (!open) return NextResponse.json({ error: "No active clock-in found." }, { status: 404 });
      const hours = roundMoney(Math.max(0.01, (Date.now() - new Date(open.clock_in).getTime()) / 3600000));
      db.prepare(`UPDATE attendance SET clock_out = ?, total_hours = ? WHERE id = ?`).run(
        new Date().toISOString(),
        hours,
        open.id
      );
      return NextResponse.json({ ok: true, id: open.id, totalHours: hours, action: "CLOCK_OUT" });
    }
  } catch (err) {
    return handleApiError(err);
  }
}
