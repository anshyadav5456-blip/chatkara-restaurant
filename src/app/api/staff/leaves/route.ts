import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { generateId } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("attendance:self");
    const body = await req.json();
    const { startDate, endDate, reason } = body;
    if (!startDate || !endDate || !reason) {
      return NextResponse.json({ error: "Dates and reason required" }, { status: 400 });
    }
    const id = generateId("lv");
    getDb()
      .prepare(
        `INSERT INTO leave_requests (id, restaurant_id, branch_id, user_id, start_date, end_date, reason, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`
      )
      .run(id, user.restaurantId, user.activeBranchId || user.branchId, user.id, String(startDate), String(endDate), String(reason).trim());
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser("staff:manage");
    const body = await req.json();
    const id = String(body.id || "");
    const status = body.status === "APPROVED" ? "APPROVED" : "REJECTED";
    getDb()
      .prepare(`UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ? AND restaurant_id = ?`)
      .run(status, user.id, id, user.restaurantId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
