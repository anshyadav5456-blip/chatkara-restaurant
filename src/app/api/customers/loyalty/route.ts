import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { calculateLoyaltyTier, generateId } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("loyalty:manage");
    const body = await req.json();
    const customerId = String(body.customerId || "");
    const txnType = body.txnType === "REDEEM" ? "REDEEM" : body.txnType === "BONUS" ? "BONUS" : "ADJUST";
    const points = Math.round(Number(body.points || 0));
    const description = String(body.description || "Manual loyalty adjustment").trim();

    if (!customerId || points === 0) {
      return NextResponse.json({ error: "Customer and non-zero points required" }, { status: 400 });
    }

    const res = withTransaction((tx) => {
      const loy = tx
        .prepare(`SELECT * FROM loyalty_accounts WHERE customer_id = ? AND restaurant_id = ?`)
        .get(customerId, user.restaurantId) as
        | { id: string; points_balance: number; lifetime_points: number }
        | undefined;
      if (!loy) throw new Error("Loyalty account not found");

      const delta = txnType === "REDEEM" ? -Math.abs(points) : txnType === "BONUS" ? Math.abs(points) : points;
      const newBalance = loy.points_balance + delta;
      if (newBalance < 0) throw new Error("Insufficient loyalty points balance");

      const newLifetime = delta > 0 ? loy.lifetime_points + delta : loy.lifetime_points;
      const newTier = calculateLoyaltyTier(newLifetime);

      tx.prepare(
        `UPDATE loyalty_accounts SET points_balance = ?, lifetime_points = ?, tier = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(newBalance, newLifetime, newTier, loy.id);
      tx.prepare(
        `INSERT INTO loyalty_transactions (id, restaurant_id, loyalty_account_id, txn_type, points, description)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(generateId("ltx"), user.restaurantId, loy.id, txnType, delta, description);

      return { newBalance, newTier };
    });

    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return handleApiError(err);
  }
}
