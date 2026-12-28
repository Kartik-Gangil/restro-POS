import type { Prisma } from "@/generated/prisma/client";
import {
  createAuditLog,
  findAuditLogsByRestaurant,
} from "@/repositories/audit.repository";

export const AUDIT_ACTIONS = [
  "ORDER_VOIDED",
  "ORDER_LINE_VOIDED",
  "DISCOUNT_APPLIED",
  "ORDER_SETTLED",
  "STAFF_RIGHTS_UPDATED",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditLogDTO {
  readonly id: string;
  readonly actorKind: string;
  readonly actorId: string | null;
  readonly actorName: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly reason: string | null;
  readonly metadata: Prisma.JsonValue | null;
  readonly createdAt: string;
}

export interface LogAuditInput {
  readonly restaurantId: string;
  readonly actorKind: "MANAGER" | "STAFF" | "SYSTEM";
  readonly actorId: string | null;
  readonly actorName?: string | null;
  readonly action: AuditAction | string;
  readonly entityType: "ORDER" | "ORDER_ITEM" | "STAFF" | "RESTAURANT" | string;
  readonly entityId: string;
  readonly reason?: string | null;
  readonly metadata?: Prisma.InputJsonValue | null;
}

/**
 * Best-effort append-only audit writer so billing/void operations never fail
 * solely due to a transient audit write error.
 */
export const logAuditEvent = async (input: LogAuditInput): Promise<void> => {
  try {
    await createAuditLog({
      restaurantId: input.restaurantId,
      actorKind: input.actorKind,
      actorId: input.actorId,
      actorName: input.actorName ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason ?? null,
      metadata: input.metadata ?? null,
    });
  } catch (err) {
    console.error("[audit] Failed to write audit log:", err);
  }
};

export const listAuditLogs = async (
  restaurantId: string,
  options?: { readonly action?: string; readonly limit?: number },
): Promise<AuditLogDTO[]> => {
  const rows = await findAuditLogsByRestaurant(restaurantId, options);
  return rows.map((row) => ({
    id: row.id,
    actorKind: row.actorKind,
    actorId: row.actorId,
    actorName: row.actorName,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    reason: row.reason,
    metadata: row.metadata,
    createdAt: row.createdAt.toISOString(),
  }));
};

export interface StaffRights {
  readonly canVoidOrders: boolean;
  readonly canApplyDiscount: boolean;
  readonly maxDiscountPct: number;
  readonly canSettleBills: boolean;
  readonly canViewReports: boolean;
}

export const defaultRightsForRole = (role: string): StaffRights => {
  if (role === "MANAGEMENT") {
    return {
      canVoidOrders: true,
      canApplyDiscount: true,
      maxDiscountPct: 25,
      canSettleBills: true,
      canViewReports: true,
    };
  }
  if (role === "WAITER") {
    return {
      canVoidOrders: false,
      canApplyDiscount: false,
      maxDiscountPct: 0,
      canSettleBills: true,
      canViewReports: false,
    };
  }
  return {
    canVoidOrders: false,
    canApplyDiscount: false,
    maxDiscountPct: 0,
    canSettleBills: false,
    canViewReports: false,
  };
};
