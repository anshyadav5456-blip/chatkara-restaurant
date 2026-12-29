import type Database from "better-sqlite3";
import { emitRealtimeEvent } from "@/lib/realtime/bus";
import { generateId } from "@/lib/utils";

export function writeAuditLog(
  db: Database.Database,
  params: {
    restaurantId?: string | null;
    branchId?: string | null;
    userId?: string | null;
    actorEmail?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: Record<string, unknown>;
    ipAddress?: string | null;
  }
): void {
  db.prepare(
    `INSERT INTO audit_logs (id, restaurant_id, branch_id, user_id, actor_email, action, entity_type, entity_id, details_json, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    generateId("aud"),
    params.restaurantId ?? null,
    params.branchId ?? null,
    params.userId ?? null,
    params.actorEmail ?? null,
    params.action,
    params.entityType,
    params.entityId ?? null,
    JSON.stringify(params.details ?? {}),
    params.ipAddress ?? null
  );
}

export function createNotification(
  db: Database.Database,
  params: {
    restaurantId: string;
    branchId?: string | null;
    targetRole?: string | null;
    targetUserId?: string | null;
    category:
      | "ORDER"
      | "KITCHEN"
      | "PAYMENT"
      | "RESERVATION"
      | "INVENTORY"
      | "STAFF"
      | "DELIVERY"
      | "REVIEW"
      | "SYSTEM";
    title: string;
    message: string;
    severity?: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
    linkUrl?: string | null;
  }
): void {
  const id = generateId("ntf");
  db.prepare(
    `INSERT INTO notifications (id, restaurant_id, branch_id, target_role, target_user_id, category, title, message, severity, link_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.restaurantId,
    params.branchId ?? null,
    params.targetRole ?? null,
    params.targetUserId ?? null,
    params.category,
    params.title,
    params.message,
    params.severity ?? "INFO",
    params.linkUrl ?? null
  );

  emitRealtimeEvent({
    type: "notification.created",
    restaurantId: params.restaurantId,
    branchId: params.branchId ?? null,
    payload: {
      id,
      category: params.category,
      title: params.title,
      message: params.message,
      severity: params.severity ?? "INFO",
      linkUrl: params.linkUrl ?? null,
    },
  });
}
