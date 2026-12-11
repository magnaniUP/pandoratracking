import prisma from "@/lib/prisma";

/**
 * Verifica o status de conexão com o banco de dados Supabase PostgreSQL.
 * Não expõe senhas e retorna diagnóstico claro sobre a conectividade.
 */
export async function checkDatabaseConnection() {
  const startTime = Date.now();

  try {
    // Verifica se as variáveis de ambiente necessárias foram configuradas
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl || databaseUrl.includes("placeholder")) {
      return {
        connected: false,
        configured: false,
        latencyMs: 0,
        message: "Variáveis de ambiente do Supabase (DATABASE_URL / DIRECT_URL) pendentes de preenchimento.",
        details: "O administrador deve configurar as URLs reais do projeto Supabase no arquivo .env.",
      };
    }

    // Executa uma query leve para testar a conectividade
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - startTime;

    return {
      connected: true,
      configured: true,
      latencyMs,
      message: "Conexão com o Supabase PostgreSQL estabelecida com sucesso.",
    };
  } catch (error) {
    return {
      connected: false,
      configured: true,
      latencyMs: Date.now() - startTime,
      message: "Falha ao conectar com o banco de dados Supabase.",
      error: error.message || "Erro desconhecido de conexão.",
      hint: "Verifique a senha do banco, o host do pooler (porta 6543) ou se o projeto Supabase está ativo.",
    };
  }
}
