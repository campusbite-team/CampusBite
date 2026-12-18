-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_ORDER', 'PREPARING', 'DELIVERING', 'ARRIVED', 'REJECTED');

-- CreateTable
CREATE TABLE "revoked_sessions" (
    "session_id" TEXT NOT NULL,
    "revoked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "revoked_sessions_pkey" PRIMARY KEY ("session_id")
);

-- CreateTable
CREATE TABLE "push_devices" (
    "id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "registered_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "recipient" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_deliveries" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "binding_id" UUID NOT NULL,
    "ticket_id" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "outcome" TEXT,

    CONSTRAINT "push_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_devices_device_id_key" ON "push_devices"("device_id");

-- CreateIndex
CREATE UNIQUE INDEX "push_devices_token_key" ON "push_devices"("token");

-- CreateIndex
CREATE INDEX "push_devices_session_id_idx" ON "push_devices"("session_id");

-- CreateIndex
CREATE INDEX "push_devices_recipient_registered_at_idx" ON "push_devices"("recipient", "registered_at");

-- CreateIndex
CREATE INDEX "notifications_recipient_created_at_id_idx" ON "notifications"("recipient", "created_at" DESC, "id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_order_id_version_key" ON "notifications"("order_id", "version");

-- CreateIndex
CREATE INDEX "push_deliveries_next_attempt_idx" ON "push_deliveries"("next_attempt");

-- CreateIndex
CREATE UNIQUE INDEX "push_deliveries_event_id_binding_id_key" ON "push_deliveries"("event_id", "binding_id");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_order_id_version_fkey" FOREIGN KEY ("order_id", "version") REFERENCES "OrderEvent"("orderId", "version") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_deliveries" ADD CONSTRAINT "push_deliveries_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_deliveries" ADD CONSTRAINT "push_deliveries_binding_id_fkey" FOREIGN KEY ("binding_id") REFERENCES "push_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
