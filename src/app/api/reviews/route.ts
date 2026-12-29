import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { handleApiError, requireTenantUser } from "@/lib/auth/rbac";
import { reviewUpdateSchema } from "@/lib/validators/schemas";

export async function GET() {
  try {
    const user = await requireTenantUser("reviews:view");
    const db = getDb();
    const reviews = db
      .prepare(
        `SELECT r.*, o.order_number, b.name AS branch_name
         FROM reviews r
         JOIN branches b ON b.id = r.branch_id
         LEFT JOIN orders o ON o.id = r.order_id
         WHERE r.restaurant_id = ?
         ORDER BY r.created_at DESC LIMIT 100`
      )
      .all(user.restaurantId) as { overall_rating: number; is_complaint: number; complaint_status: string | null }[];

    const total = reviews.length;
    const avgRating = total > 0 ? Math.round((reviews.reduce((s, r) => s + r.overall_rating, 0) / total) * 10) / 10 : 0;
    const openComplaints = reviews.filter((r) => r.is_complaint === 1 && r.complaint_status !== "RESOLVED").length;

    return NextResponse.json({ reviews, stats: { total, avgRating, openComplaints } });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireTenantUser("reviews:manage");
    const body = await req.json();
    const id = String(body.id || "");
    const parsed = reviewUpdateSchema.safeParse(body);
    if (!id || !parsed.success) {
      return NextResponse.json({ error: "Review id and valid complaintStatus required" }, { status: 400 });
    }
    const db = getDb();
    db.prepare(
      `UPDATE reviews
       SET complaint_status = ?, resolution_notes = COALESCE(?, resolution_notes),
           resolved_by = CASE WHEN ? = 'RESOLVED' THEN ? ELSE resolved_by END,
           resolved_at = CASE WHEN ? = 'RESOLVED' THEN datetime('now') ELSE resolved_at END
       WHERE id = ? AND restaurant_id = ?`
    ).run(
      parsed.data.complaintStatus,
      parsed.data.resolutionNotes ?? null,
      parsed.data.complaintStatus,
      user.id,
      parsed.data.complaintStatus,
      id,
      user.restaurantId
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
