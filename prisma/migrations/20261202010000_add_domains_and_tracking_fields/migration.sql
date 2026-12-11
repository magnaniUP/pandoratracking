-- Migration: Etapa 05 — Tabela domains (com RLS) e campos completos em tracking_links
-- Não destrutiva: preserva todos os registros existentes.

-- 1. Criar tabela domains
CREATE TABLE IF NOT EXISTS "domains" (
  "id" TEXT NOT NULL,
  "user_id" UUID,
  "domain_name" VARCHAR(255) NOT NULL,
  "status" VARCHAR(50) NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "dns_verified" BOOLEAN NOT NULL DEFAULT false,
  "ssl_enabled" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "domains_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "domains_user_id_domain_name_key" ON "domains"("user_id", "domain_name");
CREATE INDEX IF NOT EXISTS "domains_user_id_idx" ON "domains"("user_id");
CREATE INDEX IF NOT EXISTS "domains_status_idx" ON "domains"("status");

-- 2. Habilitar RLS em domains com políticas por user_id
ALTER TABLE "domains" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_select_own" ON "domains";
CREATE POLICY "tenant_select_own" ON "domains" FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "tenant_insert_own" ON "domains";
CREATE POLICY "tenant_insert_own" ON "domains" FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tenant_update_own" ON "domains";
CREATE POLICY "tenant_update_own" ON "domains" FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tenant_delete_own" ON "domains";
CREATE POLICY "tenant_delete_own" ON "domains" FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 3. Expandir tracking_links de forma não destrutiva
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "domain_id" VARCHAR(36);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "name" VARCHAR(255);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "utm_source" VARCHAR(100);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "utm_medium" VARCHAR(100);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "utm_campaign" VARCHAR(100);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "utm_content" VARCHAR(100);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "utm_term" VARCHAR(100);
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "capture_gclid" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "capture_fbclid" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "status" VARCHAR(50) NOT NULL DEFAULT 'ACTIVE';

CREATE INDEX IF NOT EXISTS "tracking_links_domain_id_idx" ON "tracking_links"("domain_id");
CREATE INDEX IF NOT EXISTS "tracking_links_status_idx" ON "tracking_links"("status");

-- 4. FK segura para domain_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tracking_links_domain_id_fkey'
  ) THEN
    ALTER TABLE "tracking_links"
      ADD CONSTRAINT "tracking_links_domain_id_fkey"
      FOREIGN KEY ("domain_id") REFERENCES "domains"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
