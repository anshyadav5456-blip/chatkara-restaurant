import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { generateBusinessInsights } from "@/lib/services/ai-insights";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("insights:view");
    const branchId = resolveScopedBranchId(user, req.nextUrl.searchParams.get("branchId"), true);
    const data = generateBusinessInsights(getDb(), user.restaurantId, branchId);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
