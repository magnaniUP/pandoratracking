-- Migration: Etapa 07 — Integração Telegram (preferências, verificação, deduplicação e retry)
-- Não destrutiva: preserva todos os registros existentes.

ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "bot_username" VARCHAR(100);
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "last_verified_at" TIMESTAMP(3);
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "last_error" TEXT;
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "notifications_enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "notify_approved" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "notify_pending" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "notify_refunded" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "notify_cancelled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "notify_rejected" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "notification_logs" ADD COLUMN IF NOT EXISTS "event_type" VARCHAR(50);
ALTER TABLE "notification_logs" ADD COLUMN IF NOT EXISTS "sent_at" TIMESTAMP(3);
ALTER TABLE "notification_logs" ADD COLUMN IF NOT EXISTS "next_retry_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "notification_logs_sale_id_event_type_key"
  ON "notification_logs"("sale_id", "event_type");
