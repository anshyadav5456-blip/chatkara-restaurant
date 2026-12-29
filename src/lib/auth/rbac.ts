import { NextResponse } from "next/server";
import { hasPermission, type Permission, type Role } from "@/lib/constants";
import { getCurrentUser, type SessionUser } from "./session";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Authentication required", 401);
  if (user.role !== "SUPER_ADMIN" && user.restaurantStatus === "SUSPENDED") {
    throw new AuthError("Restaurant account is suspended. Contact platform support.", 403);
  }
  return user;
}

export async function requirePermission(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!hasPermission(user.role, permission)) {
    throw new AuthError(`Forbidden: missing permission '${permission}'`, 403);
  }
  return user;
}

export async function requireRole(roles: readonly Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    throw new AuthError("Forbidden: insufficient role privileges", 403);
  }
  return user;
}

export async function requireTenantUser(permission?: Permission): Promise<SessionUser & { restaurantId: string }> {
  const user = permission ? await requirePermission(permission) : await requireUser();
  if (!user.restaurantId) {
    throw new AuthError("Forbidden: tenant context required", 403);
  }
  return user as SessionUser & { restaurantId: string };
}

/**
 * Resolves the effective branch filter enforcing branch-level permissions.
 * - OWNER may pass any branch within their own restaurant (or "ALL" for combined analytics).
 * - Non-OWNER staff are strictly pinned to their assigned branch_id.
 */
export function resolveScopedBranchId(
  user: SessionUser & { restaurantId: string },
  requestedBranchId?: string | null,
  allowAllForOwner = true
): string | null {
  if (user.role === "OWNER") {
    if (requestedBranchId === "ALL") {
      return allowAllForOwner ? null : user.activeBranchId;
    }
    if (requestedBranchId) return requestedBranchId;
    return user.activeBranchId;
  }
  return user.branchId ?? user.activeBranchId;
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  if (message.includes("UNIQUE constraint failed")) {
    return NextResponse.json(
      { error: "A record with this unique value already exists." },
      { status: 409 }
    );
  }
  if (message.includes("CHECK constraint failed")) {
    return NextResponse.json(
      { error: "Invalid value rejected by database constraint." },
      { status: 400 }
    );
  }
  console.error("[API ERROR]", err);
  return NextResponse.json({ error: message }, { status: 500 });
}
