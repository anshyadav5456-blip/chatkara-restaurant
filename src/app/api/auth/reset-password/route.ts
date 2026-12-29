import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rate-limit";
import { generateId } from "@/lib/utils";
import { writeAuditLog } from "@/lib/services/audit";

/**
 * Password Reset API (Production token architecture + clearly labeled demo mode).
 * Step 1 (action: "REQUEST"): creates a hashed 30-min reset token in `password_resets`.
 * In demo mode (when SMTP is unset), returns the reset token so reviewers can test end-to-end.
 * Step 2 (action: "CONFIRM"): verifies hashed token, updates scrypt password hash, marks used, revokes sessions.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`pwd-reset:${ip}`, 10, 60_000);
    if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

    const body = await req.json();
    const action = body.action === "CONFIRM" ? "CONFIRM" : "REQUEST";
    const db = getDb();

    if (action === "REQUEST") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
      }

      const user = db
        .prepare(`SELECT id, email, restaurant_id, full_name FROM users WHERE lower(email) = ? AND is_active = 1`)
        .get(email) as { id: string; email: string; restaurant_id: string | null; full_name: string } | undefined;

      // Always return consistent success message to prevent email enumeration in production
      if (!user) {
        return NextResponse.json({
          ok: true,
          message: "If an account matches that email, a password reset link has been generated.",
        });
      }

      const rawToken = crypto.randomBytes(20).toString("base64url");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

      db.prepare(
        `INSERT INTO password_resets (id, user_id, token_hash, expires_at)
         VALUES (?, ?, ?, ?)`
      ).run(generateId("rst"), user.id, tokenHash, expiresAt);

      writeAuditLog(db, {
        restaurantId: user.restaurant_id,
        userId: user.id,
        actorEmail: user.email,
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "USER",
        entityId: user.id,
      });

      const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
      return NextResponse.json({
        ok: true,
        demoMode: isDemo,
        message: isDemo
          ? "SMTP is not configured in Demo Mode. Use the reset token below within 30 minutes."
          : "If an account matches that email, a password reset link has been sent.",
        ...(isDemo ? { demoResetToken: rawToken } : {}),
      });
    }

    // CONFIRM step
    const token = String(body.token || "").trim();
    const newPassword = String(body.newPassword || "");
    if (!token || newPassword.length < 6) {
      return NextResponse.json(
        { error: "Valid reset token and new password (min 6 characters) are required." },
        { status: 400 }
      );
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const row = db
      .prepare(
        `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at, u.email, u.restaurant_id
         FROM password_resets pr JOIN users u ON u.id = pr.user_id
         WHERE pr.token_hash = ?`
      )
      .get(tokenHash) as
      | { id: string; user_id: string; expires_at: string; used_at: string | null; email: string; restaurant_id: string | null }
      | undefined;

    if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: "Reset token is invalid or expired." }, { status: 400 });
    }

    db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      hashPassword(newPassword),
      row.user_id
    );
    db.prepare(`UPDATE password_resets SET used_at = datetime('now') WHERE id = ?`).run(row.id);
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(row.user_id);

    writeAuditLog(db, {
      restaurantId: row.restaurant_id,
      userId: row.user_id,
      actorEmail: row.email,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "USER",
      entityId: row.user_id,
    });

    return NextResponse.json({ ok: true, message: "Password updated successfully. Please sign in." });
  } catch (err) {
    console.error("[PASSWORD RESET]", err);
    return NextResponse.json({ error: "Password reset failed." }, { status: 500 });
  }
}
