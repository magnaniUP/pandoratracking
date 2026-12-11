-- Migration: Etapa 05 — Presell Tracking (tempo de referência por campanha, stay_percentage e visit_id)
-- Não destrutiva: preserva todos os registros existentes.

ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "presell_reference_seconds" INTEGER NOT NULL DEFAULT 60;

ALTER TABLE "presell_events" ADD COLUMN IF NOT EXISTS "visit_id" VARCHAR(100);
ALTER TABLE "presell_events" ADD COLUMN IF NOT EXISTS "stay_percentage" DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS "presell_events_visit_id_idx" ON "presell_events"("visit_id");
CREATE INDEX IF NOT EXISTS "presell_events_campaign_id_created_at_idx" ON "presell_events"("campaign_id", "created_at");
