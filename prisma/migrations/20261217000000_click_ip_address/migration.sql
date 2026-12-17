-- Migration: Adicionar coluna ip_address na tabela clicks para análise de tráfego
ALTER TABLE "clicks" ADD COLUMN IF NOT EXISTS "ip_address" VARCHAR(45);
