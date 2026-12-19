-- CreateTable
CREATE TABLE "lead" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "company" VARCHAR(100),
    "role" VARCHAR(80),
    "spend_band" VARCHAR(20),
    "follow_up" VARCHAR(20) NOT NULL,
    "email_status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "email_sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lead_email_email_sent_at_idx" ON "lead"("email", "email_sent_at");

-- CreateIndex
CREATE UNIQUE INDEX "lead_report_id_email_key" ON "lead"("report_id", "email");

-- AddForeignKey
ALTER TABLE "lead" ADD CONSTRAINT "lead_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
