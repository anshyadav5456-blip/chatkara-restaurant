import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { generateId } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireTenantUser("customers:view");
    const search = req.nextUrl.searchParams.get("search")?.trim();
    const tier = req.nextUrl.searchParams.get("tier");
    const db = getDb();

    const where = ["c.restaurant_id = ?"];
    const args: unknown[] = [user.restaurantId];
    if (search) {
      where.push("(c.name LIKE ? OR c.phone LIKE ? OR COALESCE(c.email,'') LIKE ?)");
      const like = `%${search}%`;
      args.push(like, like, like);
    }
    if (tier && tier !== "ALL") {
      where.push("COALESCE(l.tier,'REGULAR') = ?");
      args.push(tier);
    }

    const customers = db
      .prepare(
        `SELECT c.*, COALESCE(l.points_balance, 0) AS points_balance,
                COALESCE(l.lifetime_points, 0) AS lifetime_points,
                COALESCE(l.tier, 'REGULAR') AS tier,
                l.id AS loyalty_account_id,
                (SELECT COUNT(*) FROM reviews r WHERE r.customer_id = c.id) AS review_count
         FROM customers c
         LEFT JOIN loyalty_accounts l ON l.customer_id = c.id
         WHERE ${where.join(" AND ")}
         ORDER BY c.total_spent DESC LIMIT 120`
      )
      .all(...args);

    const loyaltyTxns = db
      .prepare(
        `SELECT lt.*, c.name AS customer_name
         FROM loyalty_transactions lt
         JOIN loyalty_accounts la ON la.id = lt.loyalty_account_id
         JOIN customers c ON c.id = la.customer_id
         WHERE lt.restaurant_id = ?
         ORDER BY lt.created_at DESC LIMIT 40`
      )
      .all(user.restaurantId);

    return NextResponse.json({ customers, loyaltyTxns });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireTenantUser("customers:manage");
    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    if (!name || phone.length < 7) return NextResponse.json({ error: "Name and valid phone required" }, { status: 400 });

    const db = getDb();
    const id = generateId("cus");
    db.prepare(
      `INSERT INTO customers (id, restaurant_id, name, phone, email, address, tags_json, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, user.restaurantId, name, phone, body.email || null, body.address || null, JSON.stringify(body.tags || []), body.notes || null);
    db.prepare(`INSERT INTO loyalty_accounts (id, restaurant_id, customer_id, points_balance, lifetime_points, tier) VALUES (?, ?, ?, 0, 0, 'REGULAR')`).run(
      generateId("loy"), user.restaurantId, id
    );
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
