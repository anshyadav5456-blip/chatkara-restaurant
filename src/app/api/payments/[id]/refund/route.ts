import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { refundPaymentSchema } from "@/lib/validators/schemas";
import { refundPaymentAtomic } from "@/lib/services/payments";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("payments:refund");
    const { id } = await context.params;
    const body = await req.json();
    const parsed = refundPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid refund data" }, { status: 400 });
    }

    const result = withTransaction((tx) =>
      refundPaymentAtomic(tx, {
        paymentId: id,
        restaurantId: user.restaurantId,
        amount: parsed.data.amount,
        reason: parsed.data.reason,
        actorUserId: user.id,
        actorName: user.fullName,
      })
    );

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
