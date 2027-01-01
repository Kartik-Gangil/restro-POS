-- Extend PaymentProvider enum with Petpooja Pay+ partners
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'PINE_LABS';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'MOSAMBEE';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'BHARATPE';

-- CreateTable
CREATE TABLE IF NOT EXISTS "RestaurantPaymentConfig" (
  "id" TEXT NOT NULL,
  "restaurantId" TEXT NOT NULL,
  "provider" "PaymentProvider" NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT false,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "mode" TEXT NOT NULL DEFAULT 'TEST',
  "keyIdEncrypted" TEXT,
  "keySecretEncrypted" TEXT,
  "webhookSecretEncrypted" TEXT,
  "keyIdHint" TEXT,
  "keySecretHash" TEXT,
  "webhookSecretHash" TEXT,
  "configuredById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RestaurantPaymentConfig_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RestaurantPaymentConfig_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "RestaurantPaymentConfig_restaurantId_provider_key" ON "RestaurantPaymentConfig"("restaurantId", "provider");
CREATE INDEX IF NOT EXISTS "RestaurantPaymentConfig_restaurantId_idx" ON "RestaurantPaymentConfig"("restaurantId");
