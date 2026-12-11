-- Migration: Etapa 06 — Plataformas de Afiliados, Postbacks, Logs, Atribuição e Histórico de Status
-- Não destrutiva: preserva todos os registros existentes.

ALTER TABLE "affiliate_platforms" ADD COLUMN IF NOT EXISTS "adapter_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "affiliate_platforms" ADD COLUMN IF NOT EXISTS "supported_methods" VARCHAR(50) NOT NULL DEFAULT 'GET,POST';

ALTER TABLE "postbacks" ADD COLUMN IF NOT EXISTS "name" VARCHAR(255);
ALTER TABLE "postbacks" ADD COLUMN IF NOT EXISTS "secret_token_hash" VARCHAR(128);
ALTER TABLE "postbacks" ADD COLUMN IF NOT EXISTS "secret_token_preview" VARCHAR(24);
ALTER TABLE "postbacks" ADD COLUMN IF NOT EXISTS "encrypted_platform_secret" TEXT;
ALTER TABLE "postbacks" ADD COLUMN IF NOT EXISTS "click_id_param" VARCHAR(50) NOT NULL DEFAULT 'click_id';
ALTER TABLE "postbacks" ADD COLUMN IF NOT EXISTS "parameter_mapping" TEXT;

ALTER TABLE "sales" ALTER COLUMN "campaign_id" DROP NOT NULL;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "commission_amount" DECIMAL(10, 2);
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "attribution_status" VARCHAR(30) NOT NULL DEFAULT 'ATTRIBUTED';
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "attribution_reason" TEXT;
CREATE INDEX IF NOT EXISTS "sales_attribution_status_idx" ON "sales"("attribution_status");

CREATE TABLE IF NOT EXISTS "postback_logs" (
  "id" TEXT NOT NULL,
  "user_id" UUID,
  "postback_id" VARCHAR(36),
  "affiliate_platform_id" VARCHAR(36) NOT NULL,
  "campaign_id" VARCHAR(36),
  "sale_id" VARCHAR(36),
  "http_method" VARCHAR(10) NOT NULL,
  "request_signature_valid" BOOLEAN NOT NULL DEFAULT false,
  "processing_status" VARCHAR(50) NOT NULL,
  "error_message" TEXT,
  "transaction_id" VARCHAR(150),
  "click_id_received" VARCHAR(150),
  "sale_amount" DECIMAL(10, 2),
  "currency" VARCHAR(10),
  "sale_status" VARCHAR(50),
  "sanitized_payload" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "postback_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "postback_logs_user_id_idx" ON "postback_logs"("user_id");
CREATE INDEX IF NOT EXISTS "postback_logs_postback_id_idx" ON "postback_logs"("postback_id");
CREATE INDEX IF NOT EXISTS "postback_logs_affiliate_platform_id_idx" ON "postback_logs"("affiliate_platform_id");
CREATE INDEX IF NOT EXISTS "postback_logs_campaign_id_idx" ON "postback_logs"("campaign_id");
CREATE INDEX IF NOT EXISTS "postback_logs_processing_status_idx" ON "postback_logs"("processing_status");
CREATE INDEX IF NOT EXISTS "postback_logs_created_at_idx" ON "postback_logs"("created_at");

CREATE TABLE IF NOT EXISTS "sale_status_history" (
  "id" TEXT NOT NULL,
  "user_id" UUID,
  "sale_id" VARCHAR(36) NOT NULL,
  "previous_status" VARCHAR(50),
  "new_status" VARCHAR(50) NOT NULL,
  "source" VARCHAR(50) NOT NULL DEFAULT 'POSTBACK',
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sale_status_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "sale_status_history_user_id_idx" ON "sale_status_history"("user_id");
CREATE INDEX IF NOT EXISTS "sale_status_history_sale_id_idx" ON "sale_status_history"("sale_id");
CREATE INDEX IF NOT EXISTS "sale_status_history_created_at_idx" ON "sale_status_history"("created_at");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postback_logs_postback_id_fkey') THEN
    ALTER TABLE "postback_logs" ADD CONSTRAINT "postback_logs_postback_id_fkey"
      FOREIGN KEY ("postback_id") REFERENCES "postbacks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postback_logs_affiliate_platform_id_fkey') THEN
    ALTER TABLE "postback_logs" ADD CONSTRAINT "postback_logs_affiliate_platform_id_fkey"
      FOREIGN KEY ("affiliate_platform_id") REFERENCES "affiliate_platforms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postback_logs_sale_id_fkey') THEN
    ALTER TABLE "postback_logs" ADD CONSTRAINT "postback_logs_sale_id_fkey"
      FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sale_status_history_sale_id_fkey') THEN
    ALTER TABLE "sale_status_history" ADD CONSTRAINT "sale_status_history_sale_id_fkey"
      FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "postback_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sale_status_history" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_select_own" ON "postback_logs";
CREATE POLICY "tenant_select_own" ON "postback_logs" FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "tenant_insert_own" ON "postback_logs";
CREATE POLICY "tenant_insert_own" ON "postback_logs" FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tenant_select_own" ON "sale_status_history";
CREATE POLICY "tenant_select_own" ON "sale_status_history" FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "tenant_insert_own" ON "sale_status_history";
CREATE POLICY "tenant_insert_own" ON "sale_status_history" FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
