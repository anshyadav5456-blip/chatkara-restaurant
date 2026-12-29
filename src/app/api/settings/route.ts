import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { settingsSchema } from "@/lib/validators/schemas";
import { writeAuditLog } from "@/lib/services/audit";
import { getSupabaseStatus } from "@/lib/supabase/client";
import { isRazorpayLiveConfigured } from "@/lib/services/payments";

export async function GET() {
  try {
    const user = await requireTenantUser("settings:manage");
    const db = getDb();
    const restaurant = db.prepare(`SELECT * FROM restaurants WHERE id = ?`).get(user.restaurantId);
    const settings = db.prepare(`SELECT * FROM restaurant_settings WHERE restaurant_id = ?`).get(user.restaurantId);
    const subscription = db
      .prepare(
        `SELECT s.*, p.name AS plan_name, p.code AS plan_code, p.price_monthly,
                p.max_branches, p.max_tables, p.max_staff, p.max_menu_items, p.features_json
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.restaurant_id = ?`
      )
      .get(user.restaurantId);
    const usage = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM branches WHERE restaurant_id = ?) AS branches,
           (SELECT COUNT(*) FROM restaurant_tables WHERE restaurant_id = ? AND is_active = 1) AS tables,
           (SELECT COUNT(*) FROM users WHERE restaurant_id = ? AND is_active = 1) AS staff,
           (SELECT COUNT(*) FROM menu_items WHERE restaurant_id = ?) AS menu_items`
      )
      .get(user.restaurantId, user.restaurantId, user.restaurantId, user.restaurantId);
    const auditLogs = db
      .prepare(`SELECT * FROM audit_logs WHERE restaurant_id = ? ORDER BY created_at DESC LIMIT 40`)
      .all(user.restaurantId);

    return NextResponse.json({
      restaurant,
      settings,
      subscription,
      usage,
      auditLogs,
      integrations: {
        supabase: getSupabaseStatus(),
        razorpayLive: isRazorpayLiveConfigured(),
        aiProvider: process.env.GEMINI_API_KEY ? "Gemini API" : process.env.OPENAI_API_KEY ? "OpenAI API" : "Deterministic SQL Engine",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser("settings:manage");
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid settings" }, { status: 400 });
    }
    const d = parsed.data;
    const db = getDb();
    db.prepare(
      `UPDATE restaurant_settings SET
         tax_rate_percent = ?, service_charge_percent = ?, delivery_fee = ?, free_delivery_above = ?,
         packaging_fee = ?, loyalty_points_per_100 = ?, loyalty_point_value = ?, min_redeem_points = ?,
         reservation_slot_minutes = ?, max_party_size = ?, demo_payments_enabled = ?,
         upi_id = COALESCE(?, upi_id),
         upi_qr_image_url = COALESCE(?, upi_qr_image_url),
         payment_qr_note = COALESCE(?, payment_qr_note),
         opening_hours = COALESCE(?, opening_hours),
         require_online_prepayment = COALESCE(?, require_online_prepayment),
         allow_pay_at_counter = COALESCE(?, allow_pay_at_counter),
         receipt_footer = COALESCE(?, receipt_footer), kds_delayed_threshold_min = ?, sound_alerts_default = ?,
         updated_at = datetime('now')
       WHERE restaurant_id = ?`
    ).run(
      d.taxRatePercent, d.serviceChargePercent, d.deliveryFee, d.freeDeliveryAbove,
      d.packagingFee, d.loyaltyPointsPer100, d.loyaltyPointValue, d.minRedeemPoints,
      d.reservationSlotMinutes, d.maxPartySize, d.demoPaymentsEnabled ? 1 : 0,
      body.upiId !== undefined ? String(body.upiId).trim() : null,
      body.upiQrImageUrl !== undefined ? (body.upiQrImageUrl ? String(body.upiQrImageUrl).trim() : "") : null,
      body.paymentQrNote !== undefined ? String(body.paymentQrNote).trim() : null,
      body.openingHours !== undefined ? String(body.openingHours).trim() : null,
      body.requireOnlinePrepayment !== undefined ? (body.requireOnlinePrepayment ? 1 : 0) : null,
      body.allowPayAtCounter !== undefined ? (body.allowPayAtCounter ? 1 : 0) : null,
      d.receiptFooter ?? null, d.kdsDelayedThresholdMin, d.soundAlertsDefault ? 1 : 0,
      user.restaurantId
    );
    if (body.restaurantName || body.phone || body.gstin || body.tagline) {
      db.prepare(`UPDATE restaurants SET name = COALESCE(?, name), phone = COALESCE(?, phone), gstin = COALESCE(?, gstin), tagline = COALESCE(?, tagline), updated_at = datetime('now') WHERE id = ?`).run(
        body.restaurantName ?? null, body.phone ?? null, body.gstin ?? null, body.tagline ?? null, user.restaurantId
      );
    }
    writeAuditLog(db, {
      restaurantId: user.restaurantId, userId: user.id, actorEmail: user.email,
      action: "SETTINGS_UPDATED", entityType: "SETTINGS", entityId: user.restaurantId, details: { taxRatePercent: d.taxRatePercent, upiId: body.upiId, openingHours: body.openingHours },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
