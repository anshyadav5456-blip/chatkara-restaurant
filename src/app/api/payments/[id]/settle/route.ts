import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { settlePaymentSchema } from "@/lib/validators/schemas";
import { settlePaymentAtomic } from "@/lib/services/payments";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireTenantUser("payments:settle");
    const { id } = await context.params;
    const body = await req.json();
    const parsed = settlePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid payment data" }, { status: 400 });
    }

    const result = withTransaction((tx) =>
      settlePaymentAtomic(tx, {
        paymentId: id,
        restaurantId: user.restaurantId,
        branchId: user.role === "OWNER" ? null : user.branchId,
        method: parsed.data.method,
        cashTendered: parsed.data.cashTendered,
        gatewayPaymentId: parsed.data.gatewayPaymentId,
        isDemoPayment: parsed.data.method === "RAZORPAY_DEMO",
        actorUserId: user.id,
        actorName: user.fullName,
        idempotencyKey: parsed.data.idempotencyKey,
      })
    );

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
