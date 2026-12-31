-- Scope order idempotency keys per restaurant (was globally unique).
DROP INDEX IF EXISTS "Order_idempotencyKey_key";
CREATE UNIQUE INDEX "Order_restaurantId_idempotencyKey_key" ON "Order"("restaurantId", "idempotencyKey");
