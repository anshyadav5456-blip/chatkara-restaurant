import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import {
  buildSessionCookieOptions,
  createSessionRecord,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { registerTenantSchema } from "@/lib/validators/schemas";
import { generateId, generateToken, slugify } from "@/lib/utils";
import { writeAuditLog } from "@/lib/services/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration fields" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const email = d.email.trim().toLowerCase();
    const db = getDb();
    const exists = db.prepare(`SELECT id FROM users WHERE lower(email) = ?`).get(email);
    if (exists) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const result = withTransaction((tx) => {
      const plan = tx
        .prepare(`SELECT id FROM plans WHERE code = ?`)
        .get(d.planCode) as { id: string } | undefined;
      if (!plan) throw new Error("Selected subscription plan not found");

      const restId = generateId("rest");
      const baseSlug = slugify(d.restaurantName) || "restaurant";
      const slugExists = tx.prepare(`SELECT id FROM restaurants WHERE slug = ?`).get(baseSlug);
      const slug = slugExists ? `${baseSlug}-${restId.slice(-4)}` : baseSlug;

      tx.prepare(
        `INSERT INTO restaurants (id, slug, name, legal_name, email, phone, status, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, 'TRIAL', 0)`
      ).run(restId, slug, d.restaurantName.trim(), d.restaurantName.trim(), email, d.phone.trim());

      const now = new Date();
      const trialEnd = new Date(now.getTime() + 14 * 86400000);
      tx.prepare(
        `INSERT INTO subscriptions (id, restaurant_id, plan_id, status, current_period_start, current_period_end, billing_email)
         VALUES (?, ?, ?, 'TRIAL', ?, ?, ?)`
      ).run(generateId("sub"), restId, plan.id, now.toISOString(), trialEnd.toISOString(), email);

      tx.prepare(
        `INSERT INTO restaurant_settings (id, restaurant_id, tax_rate_percent, service_charge_percent, delivery_fee, free_delivery_above, packaging_fee, demo_payments_enabled)
         VALUES (?, ?, 5.0, 0.0, 49.0, 799.0, 20.0, 1)`
      ).run(generateId("set"), restId);

      const branchId = generateId("br");
      tx.prepare(
        `INSERT INTO branches (id, restaurant_id, code, name, address, city, phone, is_active, is_flagship)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)`
      ).run(branchId, restId, `${slug.slice(0, 3).toUpperCase()}-01`, d.branchName.trim(), d.address.trim(), d.city.trim(), d.phone.trim());

      // Seed 5 initial tables & default categories for the new tenant
      for (let i = 1; i <= 5; i++) {
        const n = String(i).padStart(2, "0");
        tx.prepare(
          `INSERT INTO restaurant_tables (id, restaurant_id, branch_id, table_number, label, section, capacity, qr_token, status)
           VALUES (?, ?, ?, ?, ?, 'Main Dining', 4, ?, 'AVAILABLE')`
        ).run(generateId("tbl"), restId, branchId, n, `Table ${n}`, `${slug}-t${n}-${generateToken(4)}`);
      }
      ["Starters", "Main Course", "Beverages", "Desserts"].forEach((name, idx) => {
        tx.prepare(
          `INSERT INTO menu_categories (id, restaurant_id, name, slug, sort_order)
           VALUES (?, ?, ?, ?, ?)`
        ).run(generateId("cat"), restId, name, slugify(name), idx + 1);
      });

      const userId = generateId("usr");
      tx.prepare(
        `INSERT INTO users (id, restaurant_id, branch_id, email, password_hash, full_name, phone, role, designation, is_active, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'OWNER', 'Founder & Owner', 1, 0)`
      ).run(userId, restId, branchId, email, hashPassword(d.password), d.ownerName.trim(), d.phone.trim());

      writeAuditLog(tx, {
        restaurantId: restId,
        branchId,
        userId,
        actorEmail: email,
        action: "TENANT_REGISTERED",
        entityType: "RESTAURANT",
        entityId: restId,
        details: { planCode: d.planCode, restaurantName: d.restaurantName },
      });

      return { userId, restId, branchId, slug };
    });

    const { token, expiresAt } = createSessionRecord(result.userId);
    const res = NextResponse.json({ ok: true, ...result, redirectTo: "/dashboard" }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions(expiresAt));
    return res;
  } catch (err) {
    console.error("[REGISTER]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
