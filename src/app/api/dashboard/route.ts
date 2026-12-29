import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  handleApiError,
  requireTenantUser,
  resolveScopedBranchId,
} from "@/lib/auth/rbac";
import { getAnalyticsReport } from "@/lib/services/analytics";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("dashboard:view");
    const preset = req.nextUrl.searchParams.get("preset") || "30d";
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");
    const requestedBranch = req.nextUrl.searchParams.get("branchId");
    const branchId = resolveScopedBranchId(user, requestedBranch, true);

    const db = getDb();
    const report = getAnalyticsReport(db, user.restaurantId, branchId, preset, from, to);

    return NextResponse.json({
      ...report,
      scopedBranchId: branchId,
      restaurantName: user.restaurantName,
      role: user.role,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
