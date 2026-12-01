CREATE TABLE "campaigns" (
    "id" SERIAL NOT NULL, "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'other', "status" TEXT NOT NULL DEFAULT 'draft',
    "discount" TEXT, "start_at" BIGINT, "end_at" BIGINT,
    "created_at" BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "campaigns_status_idx" ON "campaigns"("status");
CREATE TABLE "moderation_items" (
    "id" SERIAL NOT NULL, "item" TEXT NOT NULL, "author" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'other', "status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT "moderation_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "moderation_items_status_idx" ON "moderation_items"("status");
CREATE TABLE "rate_limit_hits" (
    "id" SERIAL NOT NULL, "endpoint" TEXT NOT NULL,
    "limit_val" TEXT NOT NULL, "hits" INTEGER NOT NULL DEFAULT 0,
    "at" BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT "rate_limit_hits_pkey" PRIMARY KEY ("id")
);
