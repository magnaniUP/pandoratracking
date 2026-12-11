-- Migration: Etapa 10 — Configurações Gerais (system_settings) e Auditoria (audit_logs)
-- Não destrutiva: preserva todos os registros existentes.

CREATE TABLE IF NOT EXISTS "system_settings" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "system_name" VARCHAR(100) NOT NULL DEFAULT 'Pandoratracking',
    "admin_name" VARCHAR(150) NOT NULL DEFAULT 'Administrador',
    "language" VARCHAR(20) NOT NULL DEFAULT 'pt-BR',
    "timezone" VARCHAR(100) NOT NULL DEFAULT 'America/Sao_Paulo',
    "default_currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "date_format" VARCHAR(30) NOT NULL DEFAULT 'DD/MM/YYYY',
    "compact_tables" BOOLEAN NOT NULL DEFAULT false,
    "auto_refresh_seconds" INTEGER NOT NULL DEFAULT 60,
    "default_utm_source" VARCHAR(100),
    "default_utm_medium" VARCHAR(100),
    "default_click_id_param" VARCHAR(50) NOT NULL DEFAULT 'click_id',
    "default_subid_param" VARCHAR(50) NOT NULL DEFAULT 'subid',
    "default_presell_reference_seconds" INTEGER NOT NULL DEFAULT 60,
    "capture_scroll_events" BOOLEAN NOT NULL DEFAULT true,
    "capture_time_events" BOOLEAN NOT NULL DEFAULT true,
    "capture_cta_events" BOOLEAN NOT NULL DEFAULT true,
    "visitor_id_cookie_days" INTEGER NOT NULL DEFAULT 30,
    "require_consent_banner" BOOLEAN NOT NULL DEFAULT false,
    "anonymize_ip" BOOLEAN NOT NULL DEFAULT true,
    "anonymize_user_agent" BOOLEAN NOT NULL DEFAULT false,
    "clicks_retention_days" INTEGER NOT NULL DEFAULT 180,
    "presell_retention_days" INTEGER NOT NULL DEFAULT 90,
    "logs_retention_days" INTEGER NOT NULL DEFAULT 90,
    "last_cleanup_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "system_settings_user_id_key" ON "system_settings"("user_id");

CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" TEXT NOT NULL,
    "user_id" UUID,
    "event_type" VARCHAR(80) NOT NULL,
    "description" TEXT NOT NULL,
    "entity_type" VARCHAR(80),
    "entity_id" VARCHAR(100),
    "result" VARCHAR(30) NOT NULL DEFAULT 'SUCCESS',
    "ip_hash" VARCHAR(128),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "audit_logs_user_id_idx" ON "audit_logs"("user_id");
CREATE INDEX IF NOT EXISTS "audit_logs_user_id_created_at_idx" ON "audit_logs"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_event_type_idx" ON "audit_logs"("event_type");
CREATE INDEX IF NOT EXISTS "audit_logs_result_idx" ON "audit_logs"("result");
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs"("created_at");
