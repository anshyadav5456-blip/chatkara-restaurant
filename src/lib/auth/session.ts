import crypto from "crypto";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import type { Role } from "@/lib/constants";
import { generateId } from "@/lib/utils";

export const SESSION_COOKIE_NAME = "chatkara_session";
export const BRANCH_COOKIE_NAME = "chatkara_branch";
const SESSION_TTL_HOURS = 72;

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "chatkara-local-dev-secret-change-in-production-64char"
  );
}

export function hashSessionToken(token: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(token)
    .digest("hex");
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantSlug: string | null;
  restaurantStatus: string | null;
  branchId: string | null;
  activeBranchId: string | null;
  designation: string | null;
  isDemo: boolean;
}

export function createSessionRecord(
  userId: string,
  meta?: { ip?: string; userAgent?: string }
): { token: string; expiresAt: string } {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_HOURS * 3600 * 1000
  ).toISOString();

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    generateId("ses"),
    userId,
    tokenHash,
    expiresAt,
    meta?.ip ?? null,
    meta?.userAgent ?? null
  );

  db.prepare(
    `UPDATE users SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
  ).run(userId);

  return { token: rawToken, expiresAt };
}

export function revokeSessionToken(rawToken: string): void {
  if (!rawToken) return;
  const db = getDb();
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(
    hashSessionToken(rawToken)
  );
}

export function getUserFromSessionToken(
  rawToken: string | undefined,
  preferredBranchId?: string | null
): SessionUser | null {
  if (!rawToken) return null;
  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT
         u.id, u.email, u.full_name, u.phone, u.role, u.restaurant_id, u.branch_id,
         u.designation, u.is_active, u.is_demo,
         r.name AS restaurant_name, r.slug AS restaurant_slug, r.status AS restaurant_status,
         s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN restaurants r ON r.id = u.restaurant_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: string;
        email: string;
        full_name: string;
        phone: string | null;
        role: Role;
        restaurant_id: string | null;
        branch_id: string | null;
        designation: string | null;
        is_active: number;
        is_demo: number;
        restaurant_name: string | null;
        restaurant_slug: string | null;
        restaurant_status: string | null;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;
  if (!row.is_active) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }

  let activeBranchId = row.branch_id;
  if (row.role === "OWNER" && row.restaurant_id) {
    if (preferredBranchId === "ALL") {
      activeBranchId = null;
    } else if (preferredBranchId) {
      const valid = db
        .prepare(
          `SELECT id FROM branches WHERE id = ? AND restaurant_id = ? AND is_active = 1`
        )
        .get(preferredBranchId, row.restaurant_id) as { id: string } | undefined;
      if (valid) activeBranchId = valid.id;
    }
    if (!activeBranchId && preferredBranchId !== "ALL") {
      const flagship = db
        .prepare(
          `SELECT id FROM branches WHERE restaurant_id = ? AND is_active = 1 ORDER BY is_flagship DESC, created_at ASC LIMIT 1`
        )
        .get(row.restaurant_id) as { id: string } | undefined;
      activeBranchId = flagship?.id ?? null;
    }
  } else if (row.role !== "SUPER_ADMIN" && row.restaurant_id && !activeBranchId) {
    const firstBranch = db
      .prepare(
        `SELECT id FROM branches WHERE restaurant_id = ? AND is_active = 1 ORDER BY is_flagship DESC, created_at ASC LIMIT 1`
      )
      .get(row.restaurant_id) as { id: string } | undefined;
    activeBranchId = firstBranch?.id ?? null;
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    restaurantSlug: row.restaurant_slug,
    restaurantStatus: row.restaurant_status,
    branchId: row.branch_id,
    activeBranchId,
    designation: row.designation,
    isDemo: Boolean(row.is_demo),
  };
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const preferredBranch = cookieStore.get(BRANCH_COOKIE_NAME)?.value ?? null;
  return getUserFromSessionToken(token, preferredBranch);
}

export function buildSessionCookieOptions(expiresAt: string) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    expires: new Date(expiresAt),
  };
}
