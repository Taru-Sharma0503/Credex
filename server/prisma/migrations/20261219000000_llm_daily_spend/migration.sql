-- CreateTable
CREATE TABLE "llm_daily_spend" (
    "day" DATE NOT NULL,
    "reserved_usd" DECIMAL(12,6) NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "llm_daily_spend_pkey" PRIMARY KEY ("day")
);
