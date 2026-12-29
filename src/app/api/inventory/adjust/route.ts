import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { handleApiError, requireTenantUser, resolveScopedBranchId } from "@/lib/auth/rbac";
import { inventoryAdjustSchema } from "@/lib/validators/schemas";
import { adjustIngredientStock } from "@/lib/services/inventory";

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("inventory:manage");
    const body = await req.json();
    const parsed = inventoryAdjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid adjustment" }, { status: 400 });
    }
    const branchId = resolveScopedBranchId(user, body.branchId, false);
    if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });

    const result = withTransaction((tx) =>
      adjustIngredientStock(tx, {
        restaurantId: user.restaurantId,
        branchId,
        ingredientId: parsed.data.ingredientId,
        txnType: parsed.data.txnType,
        quantityChange: parsed.data.quantityChange,
        unitCost: parsed.data.unitCost,
        notes: parsed.data.notes,
        idempotencyKey: parsed.data.idempotencyKey,
        userId: user.id,
      })
    );
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
