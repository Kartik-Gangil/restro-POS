import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface CreateAuditLogData {
  readonly restaurantId: string;
  readonly actorKind: "MANAGER" | "STAFF" | "SYSTEM";
  readonly actorId: string | null;
  readonly actorName: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly reason: string | null;
  readonly metadata: Prisma.InputJsonValue | null;
}

export const createAuditLog = (data: CreateAuditLogData) =>
  prisma.auditLog.create({
    data: {
      restaurantId: data.restaurantId,
      actorKind: data.actorKind,
      actorId: data.actorId,
      actorName: data.actorName,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      reason: data.reason,
      ...(data.metadata != null ? { metadata: data.metadata } : {}),
    },
  });

export const findAuditLogsByRestaurant = (
  restaurantId: string,
  options?: { readonly action?: string; readonly limit?: number },
) =>
  prisma.auditLog.findMany({
    where: {
      restaurantId,
      ...(options?.action ? { action: options.action } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(options?.limit ?? 100, 1), 500),
  });
