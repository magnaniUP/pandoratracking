-- Migration: Etapa 04 — Modos de geração (PARAMETERS/TRACKABLE), subid_param em tracking_links e índices em clicks
-- Não destrutiva: preserva todos os registros existentes.

ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "traffic_source" VARCHAR(100);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "generation_mode" VARCHAR(30) NOT NULL DEFAULT 'TRACKABLE';
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "subid_param" VARCHAR(50) DEFAULT 'subid';

CREATE INDEX IF NOT EXISTS "clicks_tracking_link_id_idx" ON "clicks"("tracking_link_id");
CREATE INDEX IF NOT EXISTS "clicks_fbclid_idx" ON "clicks"("fbclid");
