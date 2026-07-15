CREATE TYPE "ItemType" AS ENUM ('LINK', 'NOTE', 'IMAGE', 'FILE');
CREATE TYPE "ItemStatus" AS ENUM ('UNREAD', 'LATER', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED', 'DELETED');
CREATE TYPE "ReminderStatus" AS ENUM ('SCHEDULED', 'SENT', 'CANCELLED', 'FAILED');

CREATE TABLE "items" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "item_type" "ItemType" NOT NULL DEFAULT 'LINK',
  "status" "ItemStatus" NOT NULL DEFAULT 'UNREAD',
  "source" TEXT NOT NULL,
  "saved_at" TIMESTAMP(3) NOT NULL,
  "last_opened_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "archived_at" TIMESTAMP(3),
  "deleted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

INSERT INTO "items" (
  "id", "user_id", "item_type", "status", "source", "saved_at",
  "last_opened_at", "completed_at", "archived_at", "deleted_at", "created_at", "updated_at"
)
SELECT
  "id", "user_id", 'LINK'::"ItemType", "status"::text::"ItemStatus", 'legacy_link', "saved_at",
  "last_opened_at", "completed_at", "archived_at", "deleted_at", "created_at", "updated_at"
FROM "user_links";

CREATE INDEX "items_user_id_saved_at_idx" ON "items"("user_id", "saved_at" DESC);
CREATE INDEX "items_user_id_status_saved_at_idx" ON "items"("user_id", "status", "saved_at" DESC);
CREATE INDEX "items_user_id_deleted_at_saved_at_idx" ON "items"("user_id", "deleted_at", "saved_at" DESC);

ALTER TABLE "items" ADD CONSTRAINT "items_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_links" ADD CONSTRAINT "user_links_id_fkey"
  FOREIGN KEY ("id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP INDEX "user_links_user_id_saved_at_idx";
DROP INDEX "user_links_user_id_status_saved_at_idx";
DROP INDEX "user_links_user_id_deleted_at_saved_at_idx";

ALTER TABLE "user_links"
  DROP COLUMN "status",
  DROP COLUMN "saved_at",
  DROP COLUMN "last_opened_at",
  DROP COLUMN "completed_at",
  DROP COLUMN "archived_at",
  DROP COLUMN "deleted_at",
  DROP COLUMN "created_at",
  DROP COLUMN "updated_at";

CREATE TABLE "reminders" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "item_id" UUID NOT NULL,
  "scheduled_at" TIMESTAMP(3) NOT NULL,
  "timezone" TEXT NOT NULL,
  "status" "ReminderStatus" NOT NULL DEFAULT 'SCHEDULED',
  "sent_at" TIMESTAMP(3),
  "cancelled_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "reminders_user_id_status_scheduled_at_idx" ON "reminders"("user_id", "status", "scheduled_at");
CREATE INDEX "reminders_item_id_idx" ON "reminders"("item_id");

ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_item_id_fkey"
  FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP TYPE "UserLinkStatus";
