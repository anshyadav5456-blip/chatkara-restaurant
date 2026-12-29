import type Database from "better-sqlite3";
import { emitRealtimeEvent } from "@/lib/realtime/bus";
import {
  generateId,
  generateOrderNumber,
  generateToken,
  roundMoney,
} from "@/lib/utils";
import type { OrderStatus, OrderType, PaymentMethod } from "@/lib/constants";
import { createNotification, writeAuditLog } from "./audit";
import { deductInventoryForOrder } from "./inventory";
import { awardLoyaltyPointsForOrder } from "./payments";

export interface CreateOrderParams {
  restaurantId: string;
  branchId: string;
  tableId?: string | null;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  deliveryAddress?: string | null;
  deliveryInstructions?: string | null;
  notes?: string | null;
  discountAmount?: number;
  discountCode?: string | null;
  redeemPoints?: number;
  idempotencyKey?: string | null;
  source: "QR_MENU" | "WEB_MENU" | "POS" | "PHONE";
  actorUserId?: string | null;
  actorName?: string | null;
  isDemo?: boolean;
  items: {
    menuItemId: string;
    quantity: number;
    variantId?: string | null;
    addonIds?: string[];
    instructions?: string | null;
  }[];
}

export function createOrderAtomic(db: Database.Database, params: CreateOrderParams) {
  // Duplicate submission guard
  if (params.idempotencyKey) {
    const existing = db
      .prepare(`SELECT id, order_number, tracking_token, total_amount, status, payment_status FROM orders WHERE idempotency_key = ?`)
      .get(params.idempotencyKey) as
      | {
          id: string;
          order_number: string;
          tracking_token: string;
          total_amount: number;
          status: string;
          payment_status: string;
        }
      | undefined;
    if (existing) {
      return { duplicate: true, order: existing };
    }
  }

  // Verify branch belongs to tenant
  const branch = db
    .prepare(`SELECT id, name, restaurant_id FROM branches WHERE id = ? AND restaurant_id = ? AND is_active = 1`)
    .get(params.branchId, params.restaurantId) as { id: string; name: string; restaurant_id: string } | undefined;
  if (!branch) throw new Error("Branch not found or inactive for this restaurant");

  const settings = db
    .prepare(`SELECT * FROM restaurant_settings WHERE restaurant_id = ?`)
    .get(params.restaurantId) as
    | {
        tax_rate_percent: number;
        service_charge_percent: number;
        delivery_fee: number;
        free_delivery_above: number;
        packaging_fee: number;
        loyalty_point_value: number;
        min_redeem_points: number;
        require_online_prepayment?: number;
        allow_pay_at_counter?: number;
      }
    | undefined;

  const requireOnlinePrepayment = settings?.require_online_prepayment !== 0;
  const allowPayAtCounter = settings?.allow_pay_at_counter !== 0;
  if (params.source !== "POS" && params.paymentMethod === "PAY_AT_COUNTER" && !allowPayAtCounter) {
    throw new Error("Pay at Counter is disabled for this restaurant. Please complete online payment to confirm your order.");
  }

  const taxRate = settings?.tax_rate_percent ?? 5.0;
  const serviceRate = settings?.service_charge_percent ?? 0.0;
  const baseDeliveryFee = settings?.delivery_fee ?? 49.0;
  const freeDeliveryAbove = settings?.free_delivery_above ?? 799.0;
  const basePkgFee = settings?.packaging_fee ?? 20.0;

  let tableRow: { id: string; table_number: string } | undefined;
  if (params.orderType === "DINE_IN" && params.tableId) {
    tableRow = db
      .prepare(`SELECT id, table_number FROM restaurant_tables WHERE id = ? AND branch_id = ? AND restaurant_id = ?`)
      .get(params.tableId, params.branchId, params.restaurantId) as { id: string; table_number: string } | undefined;
    if (!tableRow) throw new Error("Selected table not found in this branch");
  }

  if (params.orderType === "DELIVERY" && (!params.deliveryAddress || !params.customerPhone)) {
    throw new Error("Delivery address and contact phone are required for delivery orders");
  }

  // Server-side price, availability, variant & add-on verification (never trust client totals!)
  let subtotal = 0;
  let cogsAmount = 0;
  const resolvedItems: {
    menuItemId: string;
    itemName: string;
    variantName: string | null;
    addons: { id: string; name: string; price: number }[];
    quantity: number;
    unitPrice: number;
    unitCost: number;
    addonsTotal: number;
    lineTotal: number;
    instructions: string | null;
  }[] = [];

  for (const input of params.items) {
    const item = db
      .prepare(
        `SELECT m.id, m.name, m.base_price, m.cost_price, m.is_available, m.is_sold_out,
                o.price_override, o.is_available AS branch_available, o.is_sold_out AS branch_sold_out
         FROM menu_items m
         LEFT JOIN branch_menu_overrides o ON o.menu_item_id = m.id AND o.branch_id = ?
         WHERE m.id = ? AND m.restaurant_id = ?`
      )
      .get(params.branchId, input.menuItemId, params.restaurantId) as
      | {
          id: string;
          name: string;
          base_price: number;
          cost_price: number;
          is_available: number;
          is_sold_out: number;
          price_override: number | null;
          branch_available: number | null;
          branch_sold_out: number | null;
        }
      | undefined;

    if (!item) throw new Error(`Menu item not found or unavailable`);
    const available = item.branch_available !== null ? item.branch_available : item.is_available;
    const soldOut = item.branch_sold_out !== null ? item.branch_sold_out : item.is_sold_out;
    if (!available || soldOut) {
      throw new Error(`'${item.name}' is currently sold out or unavailable`);
    }

    let unitPrice = item.price_override ?? item.base_price;
    let variantName: string | null = null;
    if (input.variantId) {
      const variant = db
        .prepare(`SELECT id, name, price_delta FROM menu_variants WHERE id = ? AND menu_item_id = ?`)
        .get(input.variantId, item.id) as { id: string; name: string; price_delta: number } | undefined;
      if (variant) {
        unitPrice = roundMoney(unitPrice + variant.price_delta);
        variantName = variant.name;
      }
    }

    const addons: { id: string; name: string; price: number }[] = [];
    let addonsTotal = 0;
    for (const aid of input.addonIds ?? []) {
      const addon = db
        .prepare(`SELECT id, name, price FROM menu_addons WHERE id = ? AND menu_item_id = ? AND is_available = 1`)
        .get(aid, item.id) as { id: string; name: string; price: number } | undefined;
      if (addon) {
        addons.push(addon);
        addonsTotal = roundMoney(addonsTotal + addon.price);
      }
    }

    const lineTotal = roundMoney((unitPrice + addonsTotal) * input.quantity);
    subtotal = roundMoney(subtotal + lineTotal);
    cogsAmount = roundMoney(cogsAmount + item.cost_price * input.quantity);

    resolvedItems.push({
      menuItemId: item.id,
      itemName: item.name,
      variantName,
      addons,
      quantity: input.quantity,
      unitPrice,
      unitCost: item.cost_price,
      addonsTotal,
      lineTotal,
      instructions: input.instructions?.trim() || null,
    });
  }

  // Upsert customer if phone supplied
  let customerId: string | null = null;
  if (params.customerPhone && params.customerPhone.trim().length >= 7) {
    const cleanPhone = params.customerPhone.trim();
    const existingCus = db
      .prepare(`SELECT id, name FROM customers WHERE restaurant_id = ? AND phone = ?`)
      .get(params.restaurantId, cleanPhone) as { id: string; name: string } | undefined;
    if (existingCus) {
      customerId = existingCus.id;
    } else {
      customerId = generateId("cus");
      db.prepare(
        `INSERT INTO customers (id, restaurant_id, name, phone, email, address, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        customerId,
        params.restaurantId,
        params.customerName?.trim() || "Guest Customer",
        cleanPhone,
        params.customerEmail?.trim() || null,
        params.deliveryAddress?.trim() || null,
        params.isDemo ? 1 : 0
      );
      db.prepare(
        `INSERT INTO loyalty_accounts (id, restaurant_id, customer_id, points_balance, lifetime_points, tier)
         VALUES (?, ?, ?, 0, 0, 'REGULAR')`
      ).run(generateId("loy"), params.restaurantId, customerId);
    }
  }

  // Promo / manual discount / loyalty redemption
  let discountAmount = 0;
  let discountReason: string | null = null;
  if (params.discountCode?.toUpperCase() === "CHATKARA10") {
    discountAmount = roundMoney(subtotal * 0.1);
    discountReason = "Promo CHATKARA10 (10% off)";
  } else if (params.discountCode?.toUpperCase() === "WELCOME100" && subtotal >= 500) {
    discountAmount = 100;
    discountReason = "Promo WELCOME100";
  } else if (params.source === "POS" && params.discountAmount && params.discountAmount > 0) {
    discountAmount = Math.min(subtotal, roundMoney(params.discountAmount));
    discountReason = "Cashier POS discount";
  }

  let pointsRedeemed = 0;
  if (customerId && params.redeemPoints && params.redeemPoints > 0) {
    const minRedeem = settings?.min_redeem_points ?? 50;
    const loy = db
      .prepare(`SELECT id, points_balance FROM loyalty_accounts WHERE customer_id = ? AND restaurant_id = ?`)
      .get(customerId, params.restaurantId) as { id: string; points_balance: number } | undefined;
    if (loy && params.redeemPoints >= minRedeem && loy.points_balance >= params.redeemPoints) {
      const value = roundMoney(params.redeemPoints * (settings?.loyalty_point_value ?? 1.0));
      const allowedValue = Math.min(value, Math.max(0, subtotal - discountAmount));
      pointsRedeemed = Math.floor(allowedValue / (settings?.loyalty_point_value ?? 1.0));
      if (pointsRedeemed > 0) {
        discountAmount = roundMoney(discountAmount + allowedValue);
        discountReason = discountReason ? `${discountReason} + ${pointsRedeemed} Loyalty Pts` : `${pointsRedeemed} Loyalty Pts redeemed`;
        db.prepare(`UPDATE loyalty_accounts SET points_balance = points_balance - ?, updated_at = datetime('now') WHERE id = ?`).run(
          pointsRedeemed,
          loy.id
        );
        db.prepare(
          `INSERT INTO loyalty_transactions (id, restaurant_id, loyalty_account_id, txn_type, points, description)
           VALUES (?, ?, ?, 'REDEEM', ?, ?)`
        ).run(generateId("ltx"), params.restaurantId, loy.id, -pointsRedeemed, `Redeemed on order`);
      }
    }
  }

  const taxable = Math.max(0, roundMoney(subtotal - discountAmount));
  const taxAmount = roundMoney((taxable * taxRate) / 100);
  const serviceCharge = params.orderType === "DINE_IN" ? roundMoney((taxable * serviceRate) / 100) : 0;
  const packagingFee = params.orderType === "DINE_IN" ? 0 : basePkgFee;
  const deliveryFee =
    params.orderType === "DELIVERY" && taxable < freeDeliveryAbove ? baseDeliveryFee : 0;
  const totalAmount = roundMoney(taxable + taxAmount + serviceCharge + packagingFee + deliveryFee);

  const orderId = generateId("ord");
  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM orders WHERE restaurant_id = ?`)
    .get(params.restaurantId) as { cnt: number };
  const orderNumber = generateOrderNumber(countRow.cnt + 101);
  const trackingToken = generateToken(18);

  const nowIso = new Date().toISOString();
  const initialPaymentStatus = "PENDING"; // Never auto-mark online payments as paid before verification!
  const isOnlinePaymentMethod = ["RAZORPAY_ONLINE", "UPI_QR", "UPI", "CARD", "RAZORPAY_DEMO"].includes(params.paymentMethod);
  const initialStatus: OrderStatus =
    params.source !== "POS" && requireOnlinePrepayment && isOnlinePaymentMethod
      ? "AWAITING_PAYMENT"
      : "NEW";

  db.prepare(
    `INSERT INTO orders (
      id, order_number, tracking_token, idempotency_key, restaurant_id, branch_id, table_id,
      customer_id, customer_name, customer_phone, customer_email, delivery_address, delivery_instructions,
      order_type, status, priority, subtotal, discount_amount, discount_reason,
      tax_rate_percent, tax_amount, service_charge, packaging_fee, delivery_fee, total_amount, cogs_amount,
      payment_method, payment_status, notes, loyalty_points_redeemed, source, is_demo, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NORMAL', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    orderId,
    orderNumber,
    trackingToken,
    params.idempotencyKey ?? null,
    params.restaurantId,
    params.branchId,
    tableRow?.id ?? null,
    customerId,
    params.customerName?.trim() || (tableRow ? `Table ${tableRow.table_number} Guest` : "Walk-in Guest"),
    params.customerPhone?.trim() || null,
    params.customerEmail?.trim() || null,
    params.deliveryAddress?.trim() || null,
    params.deliveryInstructions?.trim() || null,
    params.orderType,
    initialStatus,
    subtotal,
    discountAmount,
    discountReason,
    taxRate,
    taxAmount,
    serviceCharge,
    packagingFee,
    deliveryFee,
    totalAmount,
    cogsAmount,
    params.paymentMethod,
    initialPaymentStatus,
    params.notes?.trim() || null,
    pointsRedeemed,
    params.source,
    params.isDemo ? 1 : 0,
    params.actorUserId ?? null,
    nowIso,
    nowIso
  );

  const insertItem = db.prepare(
    `INSERT INTO order_items (id, order_id, menu_item_id, item_name, variant_name, addons_json, quantity, unit_price, unit_cost, addons_total, line_total, instructions, prep_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`
  );
  for (const ri of resolvedItems) {
    insertItem.run(
      generateId("oi"),
      orderId,
      ri.menuItemId,
      ri.itemName,
      ri.variantName,
      JSON.stringify(ri.addons),
      ri.quantity,
      ri.unitPrice,
      ri.unitCost,
      ri.addonsTotal,
      ri.lineTotal,
      ri.instructions
    );
  }

  // Pending payment record
  const paymentId = generateId("pay");
  db.prepare(
    `INSERT INTO payments (id, restaurant_id, branch_id, order_id, amount, method, status, is_demo_payment, gateway)
     VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`
  ).run(
    paymentId,
    params.restaurantId,
    params.branchId,
    orderId,
    totalAmount,
    params.paymentMethod,
    params.paymentMethod === "RAZORPAY_DEMO" ? 1 : 0,
    params.paymentMethod
  );

  // Delivery dispatch record
  if (params.orderType === "DELIVERY") {
    db.prepare(
      `INSERT INTO deliveries (id, restaurant_id, branch_id, order_id, status, address, contact_phone, instructions, delivery_fee)
       VALUES (?, ?, ?, ?, 'UNASSIGNED', ?, ?, ?, ?)`
    ).run(
      generateId("del"),
      params.restaurantId,
      params.branchId,
      orderId,
      params.deliveryAddress!.trim(),
      params.customerPhone!.trim(),
      params.deliveryInstructions?.trim() || null,
      deliveryFee
    );
  }

  // Only occupy table & notify Kitchen/Manager immediately when order is confirmed (NOT AWAITING_PAYMENT)
  if (initialStatus === "NEW") {
    if (tableRow) {
      db.prepare(`UPDATE restaurant_tables SET status = 'ORDER_PENDING', updated_at = datetime('now') WHERE id = ?`).run(
        tableRow.id
      );
      emitRealtimeEvent({
        type: "table.updated",
        restaurantId: params.restaurantId,
        branchId: params.branchId,
        payload: { tableId: tableRow.id, status: "ORDER_PENDING" },
      });
    }

    createNotification(db, {
      restaurantId: params.restaurantId,
      branchId: params.branchId,
      targetRole: "KITCHEN",
      category: "ORDER",
      title: `New Order ${orderNumber}`,
      message: `${params.orderType.replace("_", " ")}${tableRow ? ` • Table ${tableRow.table_number}` : ""} • ${resolvedItems.length} item(s)`,
      severity: "INFO",
      linkUrl: "/dashboard/kds",
    });

    emitRealtimeEvent({
      type: "order.created",
      restaurantId: params.restaurantId,
      branchId: params.branchId,
      orderNumber,
      trackingToken,
      payload: { id: orderId, orderNumber, status: "NEW", orderType: params.orderType, totalAmount, tableNumber: tableRow?.table_number ?? null },
    });
  }

  db.prepare(
    `INSERT INTO order_events (id, order_id, restaurant_id, event_type, message, actor_name)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    generateId("oe"),
    orderId,
    params.restaurantId,
    initialStatus === "AWAITING_PAYMENT" ? "AWAITING_PAYMENT" : "ORDER_PLACED",
    initialStatus === "AWAITING_PAYMENT"
      ? `Order ${orderNumber} created — awaiting verified online payment before kitchen confirmation.`
      : `Order ${orderNumber} placed (${params.orderType}${tableRow ? ` • Table ${tableRow.table_number}` : ""}).`,
    params.actorName || params.customerName || "Customer"
  );

  writeAuditLog(db, {
    restaurantId: params.restaurantId,
    branchId: params.branchId,
    userId: params.actorUserId ?? null,
    action: "ORDER_CREATED",
    entityType: "ORDER",
    entityId: orderId,
    details: { orderNumber, orderType: params.orderType, totalAmount, paymentMethod: params.paymentMethod, status: initialStatus },
  });

  return {
    duplicate: false,
    order: {
      id: orderId,
      order_number: orderNumber,
      tracking_token: trackingToken,
      subtotal,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      service_charge: serviceCharge,
      packaging_fee: packagingFee,
      delivery_fee: deliveryFee,
      total_amount: totalAmount,
      status: initialStatus,
      payment_status: "PENDING",
      payment_method: params.paymentMethod,
      payment_id: paymentId,
      table_number: tableRow?.table_number ?? null,
    },
  };
}

export function transitionOrderStatus(
  db: Database.Database,
  params: {
    orderId: string;
    restaurantId: string;
    branchId?: string | null;
    status?: OrderStatus;
    priority?: "NORMAL" | "HIGH" | "URGENT";
    waiterName?: string | null;
    cancelReason?: string;
    rejectReason?: string;
    actorUserId?: string | null;
    actorName: string;
  }
) {
  const order = db
    .prepare(
      `SELECT id, order_number, tracking_token, restaurant_id, branch_id, table_id, order_type, status, payment_status, waiter_name, collected_at, served_at
       FROM orders WHERE id = ? AND restaurant_id = ? ${params.branchId ? "AND branch_id = ?" : ""}`
    )
    .get(...(params.branchId ? [params.orderId, params.restaurantId, params.branchId] : [params.orderId, params.restaurantId])) as
    | {
        id: string;
        order_number: string;
        tracking_token: string;
        restaurant_id: string;
        branch_id: string;
        table_id: string | null;
        order_type: OrderType;
        status: OrderStatus;
        payment_status: string;
        waiter_name: string | null;
        collected_at: string | null;
        served_at: string | null;
      }
    | undefined;

  if (!order) throw new Error("Order not found");

  // Strict payment-before-confirm guard
  if (order.status === "AWAITING_PAYMENT" && params.status && params.status !== "CANCELLED" && params.status !== "AWAITING_PAYMENT") {
    throw new Error(`Order ${order.order_number} payment has not been verified yet. Confirm payment before sending to kitchen.`);
  }

  // Prevent duplicate delivery/collection confirmations
  if (params.status === "COLLECTED" && (order.status === "COLLECTED" || order.status === "SERVED" || order.status === "COMPLETED")) {
    throw new Error(`Order ${order.order_number} was already collected${order.waiter_name ? ` by ${order.waiter_name}` : ""}.`);
  }
  if (params.status === "SERVED" && (order.status === "SERVED" || order.status === "COMPLETED")) {
    throw new Error(`Order ${order.order_number} has already been marked SERVED.`);
  }

  const nextStatus = params.status ?? order.status;
  const sets: string[] = [`updated_at = datetime('now')`];
  const vals: unknown[] = [];
  const effectiveReason = params.rejectReason || params.cancelReason;

  if (params.status) {
    sets.push(`status = ?`);
    vals.push(nextStatus);
    if (nextStatus === "ACCEPTED") sets.push(`accepted_at = COALESCE(accepted_at, datetime('now'))`);
    if (nextStatus === "PREPARING") sets.push(`preparing_at = COALESCE(preparing_at, datetime('now'))`);
    if (nextStatus === "READY") sets.push(`ready_at = COALESCE(ready_at, datetime('now'))`);
    if (nextStatus === "COLLECTED") {
      sets.push(`collected_at = COALESCE(collected_at, datetime('now'))`, `collected_by = ?`);
      vals.push(params.actorName);
    }
    if (nextStatus === "SERVED") {
      sets.push(`served_at = COALESCE(served_at, datetime('now'))`, `completed_at = COALESCE(completed_at, datetime('now'))`);
    }
    if (["DELIVERED", "COMPLETED"].includes(nextStatus)) {
      sets.push(`completed_at = COALESCE(completed_at, datetime('now'))`);
    }
    if (nextStatus === "CANCELLED") {
      sets.push(`cancelled_at = datetime('now')`, `cancel_reason = ?`, `reject_reason = ?`);
      vals.push(effectiveReason || "Cancelled by staff", params.rejectReason || null);
    }
  }
  if (params.priority) {
    sets.push(`priority = ?`);
    vals.push(params.priority);
  }
  if (params.waiterName !== undefined) {
    sets.push(`waiter_name = ?`);
    vals.push(params.waiterName?.trim() || null);
  }

  vals.push(order.id);
  db.prepare(`UPDATE orders SET ${sets.join(", ")} WHERE id = ?`).run(...vals);

  if (params.status === "READY") {
    db.prepare(`UPDATE order_items SET prep_status = 'READY' WHERE order_id = ?`).run(order.id);
  } else if (params.status === "PREPARING") {
    db.prepare(`UPDATE order_items SET prep_status = 'PREPARING' WHERE order_id = ? AND prep_status = 'PENDING'`).run(order.id);
  }

  // Record normalized kitchen_events trail
  if (params.status) {
    db.prepare(
      `INSERT INTO kitchen_events (id, restaurant_id, branch_id, order_id, event_type, from_status, to_status, note, actor_user_id, actor_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateId("ke"),
      order.restaurant_id,
      order.branch_id,
      order.id,
      params.rejectReason ? "ORDER_REJECTED" : `STATUS_${nextStatus}`,
      order.status,
      nextStatus,
      effectiveReason || (params.waiterName ? `Waiter: ${params.waiterName}` : null),
      params.actorUserId ?? null,
      params.actorName
    );
  }

  // Synchronize table status automatically
  if (order.table_id && params.status) {
    let tableStatus: string | null = null;
    if (nextStatus === "ACCEPTED" || nextStatus === "PREPARING") tableStatus = "PREPARING";
    if (nextStatus === "READY" || nextStatus === "COLLECTED") tableStatus = order.payment_status === "PAID" ? "OCCUPIED" : "BILL_PENDING";
    if (nextStatus === "SERVED") tableStatus = order.payment_status === "PAID" ? "AVAILABLE" : "BILL_PENDING";
    if (nextStatus === "COMPLETED" || nextStatus === "CANCELLED") {
      const openOthers = db
        .prepare(`SELECT COUNT(*) AS c FROM orders WHERE table_id = ? AND id != ? AND status NOT IN ('COMPLETED','CANCELLED','SERVED','DELIVERED','AWAITING_PAYMENT')`)
        .get(order.table_id, order.id) as { c: number };
      if (openOthers.c === 0) tableStatus = "AVAILABLE";
    }
    if (tableStatus) {
      db.prepare(`UPDATE restaurant_tables SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(tableStatus, order.table_id);
      emitRealtimeEvent({
        type: "table.updated",
        restaurantId: order.restaurant_id,
        branchId: order.branch_id,
        payload: { tableId: order.table_id, status: tableStatus },
      });
    }
  }

  // Trigger atomic inventory deduction & loyalty points when qualifying completion happens
  if (["SERVED", "DELIVERED", "COMPLETED"].includes(nextStatus)) {
    deductInventoryForOrder(db, order.id, params.actorUserId);
    if (order.payment_status === "PAID") {
      awardLoyaltyPointsForOrder(db, order.id);
    }
  }

  // Delivery sync
  if (order.order_type === "DELIVERY" && params.status) {
    if (nextStatus === "OUT_FOR_DELIVERY") {
      db.prepare(`UPDATE deliveries SET status = 'OUT_FOR_DELIVERY', picked_up_at = COALESCE(picked_up_at, datetime('now')), updated_at = datetime('now') WHERE order_id = ?`).run(order.id);
    } else if (nextStatus === "DELIVERED" || nextStatus === "COMPLETED") {
      db.prepare(`UPDATE deliveries SET status = 'DELIVERED', delivered_at = COALESCE(delivered_at, datetime('now')), updated_at = datetime('now') WHERE order_id = ?`).run(order.id);
    }
  }

  const label = nextStatus === "READY" ? "READY FOR PICKUP" : nextStatus.replace(/_/g, " ");
  const waiterSuffix = params.waiterName ? ` (Waiter: ${params.waiterName})` : "";
  db.prepare(
    `INSERT INTO order_events (id, order_id, restaurant_id, event_type, message, actor_name)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    generateId("oe"),
    order.id,
    order.restaurant_id,
    params.rejectReason ? "ORDER_REJECTED" : `STATUS_${nextStatus}`,
    params.status
      ? `Order status updated to ${label}${waiterSuffix}${effectiveReason ? ` (${effectiveReason})` : ""}.`
      : params.waiterName !== undefined
      ? `Waiter assigned: ${params.waiterName || "Unassigned"}.`
      : `Priority set to ${params.priority}.`,
    params.actorName
  );

  if (params.status === "READY") {
    createNotification(db, {
      restaurantId: order.restaurant_id,
      branchId: order.branch_id,
      targetRole: "CASHIER",
      category: "KITCHEN",
      title: `Ready for Pickup: ${order.order_number}`,
      message: `Prepared and ready for waiter handoff / ${order.order_type === "DINE_IN" ? "table service" : order.order_type.toLowerCase()}.`,
      severity: "SUCCESS",
      linkUrl: "/dashboard/kds",
    });
  }

  emitRealtimeEvent({
    type: "order.updated",
    restaurantId: order.restaurant_id,
    branchId: order.branch_id,
    orderNumber: order.order_number,
    trackingToken: order.tracking_token,
    payload: {
      id: order.id,
      orderNumber: order.order_number,
      status: nextStatus,
      priority: params.priority,
      waiterName: params.waiterName ?? order.waiter_name,
    },
  });

  return { id: order.id, orderNumber: order.order_number, status: nextStatus };
}
