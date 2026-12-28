-- AlterTable: granular POS permissions on Staff (safe defaults for existing rows)
ALTER TABLE "Staff"
  ADD COLUMN IF NOT EXISTS "canVoidOrders" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "canApplyDiscount" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "maxDiscountPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "canSettleBills" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "canViewReports" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable: append-only AuditLog for voids, discounts, settlements, and rights changes
CREATE TABLE IF NOT EXISTS "AuditLog" (
  "id" TEXT NOT NULL,
  "restaurantId" TEXT NOT NULL,
  "actorKind" TEXT NOT NULL,
  "actorId" TEXT,
  "actorName" TEXT,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "reason" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditLog_restaurantId_createdAt_idx" ON "AuditLog"("restaurantId", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_restaurantId_action_idx" ON "AuditLog"("restaurantId", "action");
CREATE INDEX IF NOT EXISTS "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_restaurantId_fkey'
  ) THEN
    ALTER TABLE "AuditLog"
      ADD CONSTRAINT "AuditLog_restaurantId_fkey"
      FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
