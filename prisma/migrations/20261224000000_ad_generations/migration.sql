-- Migration: Criar tabela ad_generations para histórico de títulos, descrições e sitelinks
-- Não destrutiva: cria a tabela e índices apenas se ainda não existirem.

CREATE TABLE IF NOT EXISTS "ad_generations" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "source_url" TEXT NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "target_country" VARCHAR(100),
    "language" VARCHAR(20) NOT NULL,
    "analysis_json" JSONB NOT NULL,
    "headlines_json" JSONB NOT NULL,
    "descriptions_json" JSONB NOT NULL,
    "sitelinks_json" JSONB NOT NULL,
    "policy_warnings_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_generations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ad_generations_user_id_idx" ON "ad_generations"("user_id");
CREATE INDEX IF NOT EXISTS "ad_generations_user_id_created_at_idx" ON "ad_generations"("user_id", "created_at");
