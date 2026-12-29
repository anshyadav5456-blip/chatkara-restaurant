import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { generateId } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("staff:manage");
    const body = await req.json();
    const { userId, dayOfWeek, startTime, endTime, roleLabel } = body;
    const branchId = resolveScopedBranchId(user, body.branchId, false);
    if (!userId || !branchId || dayOfWeek === undefined || !startTime || !endTime) {
      return NextResponse.json({ error: "Incomplete shift schedule" }, { status: 400 });
    }
    const id = generateId("shf");
    getDb()
      .prepare(
        `INSERT INTO shifts (id, restaurant_id, branch_id, user_id, day_of_week, start_time, end_time, role_label)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, user.restaurantId, branchId, String(userId), Number(dayOfWeek), String(startTime), String(endTime), roleLabel || "Shift");
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
