import crypto from "crypto";
import type Database from "better-sqlite3";
import { emitRealtimeEvent } from "@/lib/realtime/bus";
import { calculateLoyaltyTier, generateId, roundMoney } from "@/lib/utils";
import type { PaymentMethod } from "@/lib/constants";
import { createNotification, writeAuditLog } from "./audit";
import { deductInventoryForOrder } from "./inventory";

export function awardLoyaltyPointsForOrder(
  db: Database.Database,
  orderId: string
): { awarded: number; skipped: boolean } {
  const order = db
    .prepare(
      `SELECT id, order_number, restaurant_id, customer_id, subtotal, discount_amount, payment_status, loyalty_awarded
       FROM orders WHERE id = ?`
    )
    .get(orderId) as
    | {
        id: string;
        order_number: string;
        restaurant_id: string;
        customer_id: string | null;
        subtotal: number;
        discount_amount: number;
        payment_status: string;
        loyalty_awarded: number;
      }
    | undefined;

  if (!order || !order.customer_id || order.payment_status !== "PAID" || order.loyalty_awarded === 1) {
    return { awarded: 0, skipped: true };
  }

  const settings = db
    .prepare(`SELECT loyalty_points_per_100 FROM restaurant_settings WHERE restaurant_id = ?`)
    .get(order.restaurant_id) as { loyalty_points_per_100: number } | undefined;
  const ptsPer100 = settings?.loyalty_points_per_100 ?? 5;

  const qualifying = Math.max(0, order.subtotal - order.discount_amount);
  const points = Math.floor((qualifying / 100) * ptsPer100);
  if (points <= 0) {
    db.prepare(`UPDATE orders SET loyalty_awarded = 1 WHERE id = ?`).run(order.id);
    return { awarded: 0, skipped: true };
  }

  const idempKey = `loyalty-earn:${order.id}`;
  const dup = db
    .prepare(`SELECT id FROM loyalty_transactions WHERE idempotency_key = ?`)
    .get(idempKey);
  if (dup) return { awarded: 0, skipped: true };

  let loy = db
    .prepare(`SELECT id, points_balance, lifetime_points FROM loyalty_accounts WHERE customer_id = ? AND restaurant_id = ?`)
    .get(order.customer_id, order.restaurant_id) as
    | { id: string; points_balance: number; lifetime_points: number }
    | undefined;

  if (!loy) {
    const lid = generateId("loy");
    db.prepare(
      `INSERT INTO loyalty_accounts (id, restaurant_id, customer_id, points_balance, lifetime_points, tier)
       VALUES (?, ?, ?, 0, 0, 'REGULAR')`
    ).run(lid, order.restaurant_id, order.customer_id);
    loy = { id: lid, points_balance: 0, lifetime_points: 0 };
  }

  const newLifetime = loy.lifetime_points + points;
  const newBalance = loy.points_balance + points;
  const newTier = calculateLoyaltyTier(newLifetime);

  db.prepare(
    `UPDATE loyalty_accounts SET points_balance = ?, lifetime_points = ?, tier = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(newBalance, newLifetime, newTier, loy.id);

  db.prepare(
    `INSERT INTO loyalty_transactions (id, restaurant_id, loyalty_account_id, order_id, txn_type, points, description, idempotency_key)
     VALUES (?, ?, ?, ?, 'EARN', ?, ?, ?)`
  ).run(generateId("ltx"), order.restaurant_id, loy.id, order.id, points, `Earned from order ${order.order_number}`, idempKey);

  db.prepare(`UPDATE orders SET loyalty_awarded = 1, updated_at = datetime('now') WHERE id = ?`).run(order.id);
  return { awarded: points, skipped: false };
}

export function settlePaymentAtomic(
  db: Database.Database,
  params: {
    paymentId: string;
    restaurantId: string;
    branchId?: string | null;
    method: PaymentMethod;
    cashTendered?: number;
    gatewayPaymentId?: string;
    gatewaySignature?: string;
    isDemoPayment?: boolean;
    actorUserId?: string | null;
    actorName?: string;
    idempotencyKey?: string;
    verifiedByWebhook?: boolean;
  }
) {
  const payment = db
    .prepare(
      `SELECT p.*, o.order_number, o.tracking_token, o.table_id, o.customer_id, o.order_type, o.status AS order_status, o.total_amount
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE p.id = ? AND p.restaurant_id = ? ${params.branchId ? "AND p.branch_id = ?" : ""}`
    )
    .get(...(params.branchId ? [params.paymentId, params.restaurantId, params.branchId] : [params.paymentId, params.restaurantId])) as
    | {
        id: string;
        order_id: string;
        branch_id: string;
        restaurant_id: string;
        amount: number;
        status: string;
        receipt_number: string | null;
        order_number: string;
        tracking_token: string;
        table_id: string | null;
        customer_id: string | null;
        order_type: string;
        order_status: string;
        total_amount: number;
      }
    | undefined;

  if (!payment) throw new Error("Payment record not found");
  if (payment.status === "PAID") {
    return { alreadyPaid: true, receiptNumber: payment.receipt_number, orderId: payment.order_id };
  }

  const receiptNo = payment.receipt_number || `RCP-${Date.now().toString().slice(-8)}`;
  const cashTendered = params.method === "CASH" ? (params.cashTendered ?? payment.amount) : null;
  const changeGiven = cashTendered !== null ? Math.max(0, roundMoney(cashTendered - payment.amount)) : null;

  db.prepare(
    `UPDATE payments
     SET status = 'PAID', method = ?, is_demo_payment = ?, gateway = ?, gateway_payment_id = COALESCE(?, gateway_payment_id),
         gateway_signature = COALESCE(?, gateway_signature), receipt_number = ?, cash_tendered = ?, change_given = ?,
         collected_by = ?, paid_at = datetime('now'), webhook_verified_at = CASE WHEN ? = 1 THEN datetime('now') ELSE webhook_verified_at END,
         idempotency_key = COALESCE(?, idempotency_key), updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    params.method,
    params.isDemoPayment ? 1 : 0,
    params.isDemoPayment ? "RAZORPAY_DEMO" : params.method,
    params.gatewayPaymentId ?? null,
    params.gatewaySignature ?? null,
    receiptNo,
    cashTendered,
    changeGiven,
    params.actorUserId ?? null,
    params.verifiedByWebhook ? 1 : 0,
    params.idempotencyKey ?? null,
    payment.id
  );

  const wasAwaitingPayment = payment.order_status === "AWAITING_PAYMENT";
  const promotedStatus = wasAwaitingPayment ? "NEW" : payment.order_status;

  db.prepare(
    `UPDATE orders SET payment_status = 'PAID', payment_method = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(params.method, promotedStatus, payment.order_id);

  if (wasAwaitingPayment) {
    if (payment.table_id) {
      db.prepare(`UPDATE restaurant_tables SET status = 'ORDER_PENDING', updated_at = datetime('now') WHERE id = ?`).run(
        payment.table_id
      );
      emitRealtimeEvent({
        type: "table.updated",
        restaurantId: payment.restaurant_id,
        branchId: payment.branch_id,
        payload: { tableId: payment.table_id, status: "ORDER_PENDING" },
      });
    }
    db.prepare(
      `INSERT INTO kitchen_events (id, restaurant_id, branch_id, order_id, event_type, from_status, to_status, note, actor_user_id, actor_name)
       VALUES (?, ?, ?, ?, 'PAYMENT_VERIFIED_RELEASED', 'AWAITING_PAYMENT', 'NEW', ?, ?, ?)`
    ).run(
      generateId("ke"),
      payment.restaurant_id,
      payment.branch_id,
      payment.order_id,
      `Payment verified via ${params.method}; order released to Kitchen & Manager.`,
      params.actorUserId ?? null,
      params.actorName || "Payment System"
    );
    createNotification(db, {
      restaurantId: payment.restaurant_id,
      branchId: payment.branch_id,
      targetRole: "KITCHEN",
      category: "ORDER",
      title: `Confirmed Order ${payment.order_number}`,
      message: `Payment verified (₹${payment.amount}). Ready for preparation.`,
      severity: "INFO",
      linkUrl: "/dashboard/kds",
    });
    emitRealtimeEvent({
      type: "order.created",
      restaurantId: payment.restaurant_id,
      branchId: payment.branch_id,
      orderNumber: payment.order_number,
      trackingToken: payment.tracking_token,
      payload: { id: payment.order_id, orderNumber: payment.order_number, status: "NEW", orderType: payment.order_type, totalAmount: payment.amount },
    });
  }

  // Record sale transaction ledger
  db.prepare(
    `INSERT INTO transactions (id, restaurant_id, branch_id, payment_id, order_id, txn_type, amount, method, reference_no, description, is_demo)
     VALUES (?, ?, ?, ?, ?, 'SALE', ?, ?, ?, ?, ?)`
  ).run(
    generateId("txn"),
    payment.restaurant_id,
    payment.branch_id,
    payment.id,
    payment.order_id,
    payment.amount,
    params.method,
    params.gatewayPaymentId || receiptNo,
    `${params.isDemoPayment ? "[DEMO] " : ""}Payment settled for ${payment.order_number}`,
    params.isDemoPayment ? 1 : 0
  );

  // Update customer stats
  if (payment.customer_id) {
    db.prepare(
      `UPDATE customers SET total_orders = total_orders + 1, total_spent = ROUND(total_spent + ?, 2), last_visit_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    ).run(payment.total_amount, payment.customer_id);
  }

  // Award loyalty points & trigger inventory deduction atomically
  deductInventoryForOrder(db, payment.order_id, params.actorUserId);
  const loyaltyResult = awardLoyaltyPointsForOrder(db, payment.order_id);

  // Free table if order was already served/completed
  if (payment.table_id && ["SERVED", "COMPLETED"].includes(payment.order_status)) {
    db.prepare(`UPDATE restaurant_tables SET status = 'AVAILABLE', updated_at = datetime('now') WHERE id = ?`).run(
      payment.table_id
    );
    emitRealtimeEvent({
      type: "table.updated",
      restaurantId: payment.restaurant_id,
      branchId: payment.branch_id,
      payload: { tableId: payment.table_id, status: "AVAILABLE" },
    });
  }

  db.prepare(
    `INSERT INTO order_events (id, order_id, restaurant_id, event_type, message, actor_name)
     VALUES (?, ?, ?, 'PAYMENT_PAID', ?, ?)`
  ).run(
    generateId("oe"),
    payment.order_id,
    payment.restaurant_id,
    `Payment of ₹${payment.amount} confirmed via ${params.method}${params.isDemoPayment ? " (Demo Mode)" : ""}. Receipt: ${receiptNo}`,
    params.actorName || "Cashier"
  );

  createNotification(db, {
    restaurantId: payment.restaurant_id,
    branchId: payment.branch_id,
    targetRole: "MANAGER",
    category: "PAYMENT",
    title: `Payment Received: ${payment.order_number}`,
    message: `₹${payment.amount} settled via ${params.method}${params.isDemoPayment ? " (Demo)" : ""}.`,
    severity: "SUCCESS",
    linkUrl: "/dashboard/pos",
  });

  writeAuditLog(db, {
    restaurantId: payment.restaurant_id,
    branchId: payment.branch_id,
    userId: params.actorUserId ?? null,
    action: "PAYMENT_SETTLED",
    entityType: "PAYMENT",
    entityId: payment.id,
    details: { orderNumber: payment.order_number, amount: payment.amount, method: params.method, receiptNo, demo: Boolean(params.isDemoPayment) },
  });

  emitRealtimeEvent({
    type: "payment.updated",
    restaurantId: payment.restaurant_id,
    branchId: payment.branch_id,
    orderNumber: payment.order_number,
    trackingToken: payment.tracking_token,
    payload: { paymentId: payment.id, orderId: payment.order_id, status: "PAID", method: params.method, receiptNumber: receiptNo },
  });

  return {
    alreadyPaid: false,
    receiptNumber: receiptNo,
    orderId: payment.order_id,
    changeGiven,
    loyaltyPointsAwarded: loyaltyResult.awarded,
  };
}

export function refundPaymentAtomic(
  db: Database.Database,
  params: {
    paymentId: string;
    restaurantId: string;
    amount: number;
    reason: string;
    actorUserId?: string | null;
    actorName: string;
  }
) {
  const payment = db
    .prepare(
      `SELECT p.*, o.order_number, o.tracking_token
       FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.id = ? AND p.restaurant_id = ?`
    )
    .get(params.paymentId, params.restaurantId) as
    | {
        id: string;
        order_id: string;
        branch_id: string;
        amount: number;
        refund_amount: number;
        status: string;
        order_number: string;
        tracking_token: string;
      }
    | undefined;

  if (!payment) throw new Error("Payment not found");
  if (payment.status !== "PAID") throw new Error("Only PAID payments can be refunded");
  if (params.amount <= 0 || params.amount > roundMoney(payment.amount - payment.refund_amount)) {
    throw new Error("Refund amount exceeds refundable balance");
  }

  const totalRefunded = roundMoney(payment.refund_amount + params.amount);
  db.prepare(
    `UPDATE payments SET status = 'REFUNDED', refund_amount = ?, refund_reason = ?, refunded_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
  ).run(totalRefunded, params.reason, payment.id);
  db.prepare(`UPDATE orders SET payment_status = 'REFUNDED', updated_at = datetime('now') WHERE id = ?`).run(payment.order_id);

  db.prepare(
    `INSERT INTO transactions (id, restaurant_id, branch_id, payment_id, order_id, txn_type, amount, method, description)
     VALUES (?, ?, ?, ?, ?, 'REFUND', ?, 'REFUND', ?)`
  ).run(generateId("txn"), params.restaurantId, payment.branch_id, payment.id, payment.order_id, -params.amount, `Refund ${payment.order_number}: ${params.reason}`);

  writeAuditLog(db, {
    restaurantId: params.restaurantId,
    branchId: payment.branch_id,
    userId: params.actorUserId ?? null,
    action: "PAYMENT_REFUNDED",
    entityType: "PAYMENT",
    entityId: payment.id,
    details: { orderNumber: payment.order_number, amount: params.amount, reason: params.reason },
  });

  emitRealtimeEvent({
    type: "payment.updated",
    restaurantId: params.restaurantId,
    branchId: payment.branch_id,
    orderNumber: payment.order_number,
    trackingToken: payment.tracking_token,
    payload: { paymentId: payment.id, orderId: payment.order_id, status: "REFUNDED" },
  });

  return { paymentId: payment.id, refundedAmount: totalRefunded };
}

export function verifyRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(razorpaySignature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isRazorpayLiveConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}
