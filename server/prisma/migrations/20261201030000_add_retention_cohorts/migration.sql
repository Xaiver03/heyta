CREATE TABLE "retention_cohorts" (
  "id" SERIAL NOT NULL, "cohort" TEXT NOT NULL, "d1" INTEGER, "d7" INTEGER, "d30" INTEGER,
  "created_at" BIGINT NOT NULL DEFAULT 0, CONSTRAINT "retention_cohorts_pkey" PRIMARY KEY ("id")
);
