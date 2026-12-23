import prisma from "@/lib/prisma";
import { assertResourceOwnership } from "@/lib/auth/session";

/**
 * Lista o histórico de gerações de anúncios de um usuário.
 */
export async function listAdGenerations(userId, { limit = 50 } = {}) {
  return prisma.adGeneration.findMany({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
    take: limit,
  });
}

/**
 * Busca uma geração específica validando propriedade do usuário.
 */
export async function getAdGenerationById(id, userId) {
  const record = await prisma.adGeneration.findUnique({
    where: { id },
  });
  if (!record) return null;
  assertResourceOwnership(userId, record.user_id);
  return record;
}

/**
 * Salva uma nova geração de anúncios no histórico (sem armazenar HTML bruto ou segredos).
 */
export async function createAdGeneration(data, userId) {
  return prisma.adGeneration.create({
    data: {
      user_id: userId,
      source_url: String(data.source_url || "").slice(0, 2048),
      product_name: String(data.product_name || "Produto sem nome").slice(0, 255),
      target_country: data.target_country
        ? String(data.target_country).slice(0, 100)
        : null,
      language: String(data.language || "pt-BR").slice(0, 20),
      analysis_json: data.analysis_json || {},
      headlines_json: data.headlines_json || {},
      descriptions_json: data.descriptions_json || [],
      sitelinks_json: data.sitelinks_json || [],
      policy_warnings_json: data.policy_warnings_json || [],
    },
  });
}

/**
 * Atualiza uma geração salva (edições manuais em títulos, descrições ou sitelinks).
 */
export async function updateAdGeneration(id, data, userId) {
  const existing = await getAdGenerationById(id, userId);
  if (!existing) {
    const err = new Error("Geração não encontrada.");
    err.statusCode = 404;
    throw err;
  }

  return prisma.adGeneration.update({
    where: { id },
    data: {
      ...(data.product_name !== undefined && {
        product_name: String(data.product_name).slice(0, 255),
      }),
      ...(data.target_country !== undefined && {
        target_country: data.target_country
          ? String(data.target_country).slice(0, 100)
          : null,
      }),
      ...(data.language !== undefined && {
        language: String(data.language).slice(0, 20),
      }),
      ...(data.headlines_json !== undefined && {
        headlines_json: data.headlines_json,
      }),
      ...(data.descriptions_json !== undefined && {
        descriptions_json: data.descriptions_json,
      }),
      ...(data.sitelinks_json !== undefined && {
        sitelinks_json: data.sitelinks_json,
      }),
    },
  });
}

/**
 * Remove uma geração salva do histórico.
 */
export async function deleteAdGeneration(id, userId) {
  const existing = await getAdGenerationById(id, userId);
  if (!existing) {
    const err = new Error("Geração não encontrada.");
    err.statusCode = 404;
    throw err;
  }

  await prisma.adGeneration.delete({
    where: { id },
  });

  return { deleted: true, id };
}
