-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'PAYMENT_CONFIRMED';
ALTER TYPE "NotificationType" ADD VALUE 'PAYMENT_REJECTED';

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "payment_version" INTEGER,
ALTER COLUMN "version" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "notifications_order_id_payment_version_key" ON "notifications"("order_id", "payment_version");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

