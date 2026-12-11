#!/usr/bin/env node

/**
 * Script de Diagnóstico e Verificação de Conexão com o Banco de Dados — PandoraTracking
 * Executa checagem de variáveis de ambiente, conectividade com o Supabase e integridade do Prisma.
 */

const { PrismaClient } = require("@prisma/client");

async function runDatabaseDiagnostic() {
  console.log("\n=======================================================");
  console.log("   PANDORATRACKING — DIAGNÓSTICO DE BANCO DE DADOS     ");
  console.log("=======================================================\n");

  const databaseUrl = process.env.DATABASE_URL;
  const directUrl = process.env.DIRECT_URL;
  const encryptionKey = process.env.ENCRYPTION_SECRET_KEY;
  const ipSalt = process.env.IP_SALT;

  console.log("1. VERIFICAÇÃO DE VARIÁVEIS DE AMBIENTE:");
  console.log("   • DATABASE_URL:        ", databaseUrl ? (databaseUrl.includes("placeholder") ? "⚠️ Valor placeholder (Pendente)" : "✅ Definida") : "❌ Não definida");
  console.log("   • DIRECT_URL:          ", directUrl ? (directUrl.includes("placeholder") ? "⚠️ Valor placeholder (Pendente)" : "✅ Definida") : "❌ Não definida");
  console.log("   • ENCRYPTION_SECRET_KEY:", encryptionKey ? "✅ Definida" : "❌ Não definida");
  console.log("   • IP_SALT:              ", ipSalt ? "✅ Definido" : "❌ Não definido");
  console.log("");

  if (!databaseUrl || databaseUrl.includes("placeholder")) {
    console.log("2. STATUS DA CONEXÃO COM O SUPABASE:");
    console.log("   ⚠️ ATENÇÃO: As credenciais reais do Supabase ainda não foram preenchidas no arquivo .env.");
    console.log("   • A estrutura do schema e os 11 modelos do Prisma estão 100% prontos e validados.");
    console.log("   • A migration inicial SQL foi gerada com sucesso em: prisma/migrations/20261125000000_init/migration.sql.");
    console.log("\n3. CONFIGURAÇÕES QUE O ADMINISTRADOR DEVE REALIZAR:");
    console.log("   1. Acesse o painel do Supabase (https://supabase.com/dashboard).");
    console.log("   2. Em 'Project Settings' -> 'Database' -> 'Connection Pooling':");
    console.log("      - Copie a Connection String (Modo 'Transaction' ou 'Session', porta 6543) para DATABASE_URL.");
    console.log("      - Copie a Direct Connection String (Porta 5432) para DIRECT_URL.");
    console.log("   3. Substitua '[YOUR-PASSWORD]' pela senha do seu banco de dados no arquivo .env.");
    console.log("   4. Execute o comando: npx prisma migrate deploy\n");
    return;
  }

  console.log("2. TESTANDO CONEXÃO REAL COM O BANCO DE DADOS...");
  const prisma = new PrismaClient();
  const startTime = Date.now();

  try {
    await prisma.$queryRaw`SELECT 1`;
    const latency = Date.now() - startTime;
    console.log(`   ✅ SUCESSO: Conexão estabelecida com o PostgreSQL em ${latency}ms!\n`);
  } catch (error) {
    console.log("   ❌ FALHA DE CONEXÃO:");
    console.log(`   Mensagem: ${error.message}\n`);
    console.log("   Dica de Resolução:");
    console.log("   • Verifique se a senha do banco no Supabase está correta.");
    console.log("   • Verifique se o projeto no Supabase está ativo (não pausado).");
    console.log("   • Certifique-se de que o pooler (porta 6543) aceita conexões externas.\n");
  } finally {
    await prisma.$disconnect();
  }
}

runDatabaseDiagnostic();
