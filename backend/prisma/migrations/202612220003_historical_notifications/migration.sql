-- Use the original rollout, not the time this fix runs. New inbox items may still be unread.
DO $$
DECLARE
    rollout timestamptz;
BEGIN
    -- A shadow schema may be replayed without Prisma's deployment history.
    IF to_regclass(format('%I._prisma_migrations', current_schema())) IS NULL THEN
        RETURN;
    END IF;

    SELECT min(started_at) INTO rollout
    FROM "_prisma_migrations"
    WHERE migration_name = '202612220002_notifications'
      AND finished_at IS NOT NULL AND rolled_back_at IS NULL;

    IF rollout IS NULL THEN
        RETURN;
    END IF;

    -- Match NotificationWorker.collect() and leave the delivery queue untouched.
    INSERT INTO "notifications" ("id", "order_id", "version", "recipient", "type", "created_at", "is_read")
    SELECT gen_random_uuid(), e."orderId", e."version",
           CASE WHEN e."status" = 'PENDING' THEN 'shop:' || o."restaurantId"::text
                ELSE 'student:' || o."studentId"::text END,
           (CASE WHEN e."status" = 'PENDING' THEN 'NEW_ORDER'
                 ELSE e."status"::text END)::"NotificationType",
           e."at", true
    FROM "OrderEvent" e
    JOIN "Order" o ON o."id" = e."orderId"
    WHERE e."at" < rollout
      AND e."status" IN ('PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'REJECTED')
    ON CONFLICT ("order_id", "version") DO UPDATE
        SET "is_read" = true WHERE NOT "notifications"."is_read";
END $$;
