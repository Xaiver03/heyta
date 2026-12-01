CREATE TABLE "push_tasks" (
  "id" SERIAL NOT NULL, "title" TEXT NOT NULL, "target" TEXT,
  "status" TEXT NOT NULL DEFAULT 'draft', "sent_at" BIGINT,
  "created_at" BIGINT NOT NULL DEFAULT 0, CONSTRAINT "push_tasks_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "auto_discounts" (
  "id" SERIAL NOT NULL, "name" TEXT NOT NULL, "condition" TEXT NOT NULL,
  "off" TEXT NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" BIGINT NOT NULL DEFAULT 0, CONSTRAINT "auto_discounts_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "experiments" (
  "id" SERIAL NOT NULL, "name" TEXT NOT NULL, "hypothesis" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft', "lift" TEXT,
  "created_at" BIGINT NOT NULL DEFAULT 0, CONSTRAINT "experiments_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "export_tasks" (
  "id" SERIAL NOT NULL, "kind" TEXT NOT NULL, "scope" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "created_at" BIGINT NOT NULL DEFAULT 0, CONSTRAINT "export_tasks_pkey" PRIMARY KEY ("id")
);
