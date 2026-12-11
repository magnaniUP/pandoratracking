-- Migration: Etapa 09 — Módulo de Investimentos em Anúncios (ad_investments)
-- Não destrutiva: preserva todos os registros existentes.

CREATE TABLE IF NOT EXISTS "ad_investments" (
    "id" TEXT NOT NULL,
    "user_id" UUID,
    "campaign_id" VARCHAR(36),
    "traffic_source" VARCHAR(100) NOT NULL,
    "investment_date" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "notes" TEXT,
    "source_type" VARCHAR(30) NOT NULL DEFAULT 'MANUAL',
    "external_reference" VARCHAR(150),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_investments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ad_investments_user_id_idx" ON "ad_investments"("user_id");
CREATE INDEX IF NOT EXISTS "ad_investments_user_id_investment_date_idx" ON "ad_investments"("user_id", "investment_date");
CREATE INDEX IF NOT EXISTS "ad_investments_campaign_id_idx" ON "ad_investments"("campaign_id");
CREATE INDEX IF NOT EXISTS "ad_investments_traffic_source_idx" ON "ad_investments"("traffic_source");
CREATE INDEX IF NOT EXISTS "ad_investments_investment_date_idx" ON "ad_investments"("investment_date");
CREATE INDEX IF NOT EXISTS "ad_investments_currency_idx" ON "ad_investments"("currency");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ad_investments_campaign_id_fkey'
    ) THEN
        ALTER TABLE "ad_investments"
        ADD CONSTRAINT "ad_investments_campaign_id_fkey"
        FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
