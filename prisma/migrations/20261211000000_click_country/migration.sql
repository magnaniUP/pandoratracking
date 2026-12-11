-- Migration: Adicionar coluna country opcional na tabela clicks (via cabeçalho CDN/Vercel sem armazenar IP)
ALTER TABLE "clicks" ADD COLUMN IF NOT EXISTS "country" VARCHAR(100);
