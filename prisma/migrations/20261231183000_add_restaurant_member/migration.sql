-- CreateTable
CREATE TABLE IF NOT EXISTS "RestaurantMember" (
  "id" TEXT NOT NULL,
  "restaurantId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'MANAGER',
  "addedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RestaurantMember_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RestaurantMember_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "RestaurantMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "RestaurantMember_restaurantId_userId_key" ON "RestaurantMember"("restaurantId", "userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "RestaurantMember_restaurantId_idx" ON "RestaurantMember"("restaurantId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "RestaurantMember_userId_idx" ON "RestaurantMember"("userId");

-- Backfill existing restaurant owners as restaurant-scoped ADMIN members
INSERT INTO "RestaurantMember" ("id", "restaurantId", "userId", "role", "addedById", "createdAt")
SELECT
  'rm_' || r."id",
  r."id",
  r."ownerId",
  'ADMIN'::"UserRole",
  NULL,
  CURRENT_TIMESTAMP
FROM "Restaurant" r
WHERE r."deletedAt" IS NULL
ON CONFLICT ("restaurantId", "userId") DO NOTHING;
