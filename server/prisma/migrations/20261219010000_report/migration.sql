-- CreateTable
CREATE TABLE "report" (
    "id" TEXT NOT NULL,
    "public_id" VARCHAR(16) NOT NULL,
    "workload" JSONB NOT NULL,
    "analysis" JSONB NOT NULL,
    "prices_checked_at" VARCHAR(10) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "report_public_id_key" ON "report"("public_id");
