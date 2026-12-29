import { NextRequest, NextResponse } from "next/server";
import { BRANCH_COOKIE_NAME, getCurrentUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null }, { status: 401 });

  const db = getDb();
  let branches: { id: string; name: string; city: string; code: string; is_flagship: number; is_active: number }[] = [];
  if (user.restaurantId) {
    branches = db
      .prepare(
        `SELECT id, name, city, code, is_flagship, is_active FROM branches WHERE restaurant_id = ? AND is_active = 1 ORDER BY is_flagship DESC, created_at ASC`
      )
      .all(user.restaurantId) as typeof branches;
  }
  return NextResponse.json({ user, branches });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const branchId = String(body.branchId || "");

  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Only owners can switch branches" }, { status: 403 });
  }
  if (branchId !== "ALL") {
    const db = getDb();
    const exists = db
      .prepare(`SELECT id FROM branches WHERE id = ? AND restaurant_id = ? AND is_active = 1`)
      .get(branchId, user.restaurantId);
    if (!exists) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }
  }

  const res = NextResponse.json({ ok: true, activeBranchId: branchId });
  res.cookies.set(BRANCH_COOKIE_NAME, branchId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
