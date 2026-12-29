import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import {
  buildSessionCookieOptions,
  createSessionRecord,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { getHomeRouteForRole, type Role } from "@/lib/constants";
import { loginSchema } from "@/lib/validators/schemas";
import { writeAuditLog } from "@/lib/services/audit";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`login:${ip}`, 25, 60_000);
    if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email and password are required." }, { status: 400 });
    }

    const db = getDb();
    const email = parsed.data.email.trim().toLowerCase();
    const user = db
      .prepare(
        `SELECT u.*, r.status AS restaurant_status, r.name AS restaurant_name
         FROM users u
         LEFT JOIN restaurants r ON r.id = u.restaurant_id
         WHERE lower(u.email) = ?`
      )
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          full_name: string;
          role: Role;
          restaurant_id: string | null;
          branch_id: string | null;
          is_active: number;
          restaurant_status: string | null;
          restaurant_name: string | null;
        }
      | undefined;

    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    if (!user.is_active) {
      return NextResponse.json({ error: "Your account has been deactivated. Contact your manager." }, { status: 403 });
    }
    if (parsed.data.expectedRole && user.role !== parsed.data.expectedRole) {
      const hint =
        user.role === "OWNER"
          ? "This is an Owner account. Please sign in at the Owner Login page."
          : user.role === "MANAGER"
          ? "This is a Manager account. Please sign in at the Manager Login page."
          : `Only ${parsed.data.expectedRole === "OWNER" ? "Owner" : "Manager"} accounts can sign in here.`;
      return NextResponse.json({ error: hint }, { status: 403 });
    }
    if (user.role !== "OWNER" && user.role !== "MANAGER") {
      return NextResponse.json(
        { error: "This simplified workspace only allows Owner and Manager logins." },
        { status: 403 }
      );
    }
    if (user.restaurant_status === "SUSPENDED") {
      return NextResponse.json({ error: "This restaurant account is suspended." }, { status: 403 });
    }

    const { token, expiresAt } = createSessionRecord(user.id, {
      ip: req.headers.get("x-forwarded-for") || "local",
      userAgent: req.headers.get("user-agent") || "",
    });

    writeAuditLog(db, {
      restaurantId: user.restaurant_id,
      branchId: user.branch_id,
      userId: user.id,
      actorEmail: user.email,
      action: "USER_LOGIN",
      entityType: "USER",
      entityId: user.id,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        restaurantId: user.restaurant_id,
        restaurantName: user.restaurant_name,
        branchId: user.branch_id,
      },
      redirectTo: getHomeRouteForRole(user.role),
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions(expiresAt));
    return res;
  } catch (err) {
    console.error("[LOGIN]", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
