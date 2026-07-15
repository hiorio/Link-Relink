CREATE TYPE "AccountType" AS ENUM ('ANONYMOUS', 'REGISTERED');
CREATE TYPE "DevicePlatform" AS ENUM ('ios', 'android', 'web');
CREATE TYPE "UserLinkStatus" AS ENUM ('UNREAD', 'LATER', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED', 'DELETED');
CREATE TYPE "AnalysisStatus" AS ENUM ('QUEUED', 'EXTRACTING', 'ANALYZING', 'COMPLETED', 'PARTIAL', 'FAILED');

CREATE TABLE "users" (
  "id" UUID NOT NULL,
  "account_type" "AccountType" NOT NULL DEFAULT 'ANONYMOUS',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "devices" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "device_id" TEXT NOT NULL,
  "platform" "DevicePlatform" NOT NULL,
  "push_token" TEXT,
  "app_version" TEXT,
  "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "contents" (
  "id" UUID NOT NULL,
  "normalized_url" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "title" TEXT,
  "description" TEXT,
  "site_name" TEXT,
  "author" TEXT,
  "image_url" TEXT,
  "content_type" TEXT,
  "published_at" TIMESTAMP(3),
  "analysis_status" "AnalysisStatus" NOT NULL DEFAULT 'QUEUED',
  "extraction_status" TEXT NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "contents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "user_links" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "content_id" UUID NOT NULL,
  "original_url" TEXT NOT NULL,
  "status" "UserLinkStatus" NOT NULL DEFAULT 'UNREAD',
  "saved_at" TIMESTAMP(3) NOT NULL,
  "last_opened_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "archived_at" TIMESTAMP(3),
  "deleted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "save_requests" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "user_link_id" UUID NOT NULL,
  "client_request_id" UUID NOT NULL,
  "duplicate" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "save_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "devices_device_id_key" ON "devices"("device_id");
CREATE INDEX "devices_user_id_idx" ON "devices"("user_id");
CREATE UNIQUE INDEX "contents_normalized_url_key" ON "contents"("normalized_url");
CREATE INDEX "contents_analysis_status_created_at_idx" ON "contents"("analysis_status", "created_at");
CREATE UNIQUE INDEX "user_links_user_id_content_id_key" ON "user_links"("user_id", "content_id");
CREATE INDEX "user_links_user_id_saved_at_idx" ON "user_links"("user_id", "saved_at" DESC);
CREATE INDEX "user_links_user_id_status_saved_at_idx" ON "user_links"("user_id", "status", "saved_at" DESC);
CREATE INDEX "user_links_user_id_deleted_at_saved_at_idx" ON "user_links"("user_id", "deleted_at", "saved_at" DESC);
CREATE UNIQUE INDEX "save_requests_user_id_client_request_id_key" ON "save_requests"("user_id", "client_request_id");
CREATE INDEX "save_requests_user_link_id_idx" ON "save_requests"("user_link_id");

ALTER TABLE "devices" ADD CONSTRAINT "devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_links" ADD CONSTRAINT "user_links_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_links" ADD CONSTRAINT "user_links_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "save_requests" ADD CONSTRAINT "save_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "save_requests" ADD CONSTRAINT "save_requests_user_link_id_fkey" FOREIGN KEY ("user_link_id") REFERENCES "user_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;
