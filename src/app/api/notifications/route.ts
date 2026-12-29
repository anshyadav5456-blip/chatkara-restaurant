import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";

export async function GET() {
  try {
    const user = await requireTenantUser("notifications:view");
    const db = getDb();
    const notifications = db
      .prepare(
        `SELECT * FROM notifications
         WHERE restaurant_id = ?
           AND (target_user_id IS NULL OR target_user_id = ?)
         ORDER BY created_at DESC LIMIT 60`
      )
      .all(user.restaurantId, user.id) as { is_read: number }[];
    const unreadCount = notifications.filter((n) => n.is_read === 0).length;
    return NextResponse.json({ notifications, unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser("notifications:view");
    const body = await req.json().catch(() => ({}));
    const db = getDb();
    if (body.markAllRead) {
      db.prepare(`UPDATE notifications SET is_read = 1 WHERE restaurant_id = ?`).run(user.restaurantId);
    } else if (body.id) {
      db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND restaurant_id = ?`).run(String(body.id), user.restaurantId);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
