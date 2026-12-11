-- Migration: Etapa 08 — Integração Google Ads e Conversões Offline (GCLID/GBRAID/WBRAID, Fila, Ajustes)
-- Não destrutiva: preserva todos os registros existentes.

ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "google_conversion_action_id" VARCHAR(100);

ALTER TABLE "clicks" ADD COLUMN IF NOT EXISTS "gbraid" VARCHAR(255);
ALTER TABLE "clicks" ADD COLUMN IF NOT EXISTS "wbraid" VARCHAR(255);
CREATE INDEX IF NOT EXISTS "clicks_gbraid_idx" ON "clicks"("gbraid");
CREATE INDEX IF NOT EXISTS "clicks_wbraid_idx" ON "clicks"("wbraid");

ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "login_customer_id" VARCHAR(100);
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "account_name" VARCHAR(255);
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "default_currency" VARCHAR(10) NOT NULL DEFAULT 'USD';
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "timezone" VARCHAR(100) NOT NULL DEFAULT 'America/Sao_Paulo';
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "event_type" VARCHAR(50) NOT NULL DEFAULT 'PURCHASE';
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "send_statuses" VARCHAR(100) NOT NULL DEFAULT 'APPROVED';
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "use_commission_value" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "last_verified_at" TIMESTAMP(3);
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "last_error" TEXT;

ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "campaign_id" VARCHAR(36);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "click_id" VARCHAR(100);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "identifier_type" VARCHAR(20);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "identifier_value" VARCHAR(255);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "conversion_action_id" VARCHAR(100);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "conversion_value" DECIMAL(10, 2);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "currency_code" VARCHAR(10);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "conversion_date_time" VARCHAR(50);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "order_id" VARCHAR(150);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "adjustment_type" VARCHAR(30) NOT NULL DEFAULT 'NONE';
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "adjustment_status" VARCHAR(30);
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "api_response_raw" TEXT;
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "next_retry_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "conversion_logs_sale_id_adjustment_type_key"
  ON "conversion_logs"("sale_id", "adjustment_type");
CREATE INDEX IF NOT EXISTS "conversion_logs_campaign_id_idx" ON "conversion_logs"("campaign_id");
CREATE INDEX IF NOT EXISTS "conversion_logs_next_retry_at_idx" ON "conversion_logs"("next_retry_at");
