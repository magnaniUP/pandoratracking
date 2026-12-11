-- Migration: Etapa 08B — Feed CSV Agendado via URL HTTPS para Google Ads
-- Não destrutiva: preserva todos os registros existentes.

ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "feed_token_hash" VARCHAR(128);
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "feed_token_preview" VARCHAR(24);
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "feed_conversion_name" VARCHAR(255);
