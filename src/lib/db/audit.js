import prisma from "@/lib/prisma";
import { hashIp, redactSecrets } from "@/lib/crypto";

/**
 * Módulo de Auditoria e Logs de Segurança (AuditLogs).
 * Nunca armazena senhas, tokens ou segredos.
 */
export async function recordAuditLog({
  userId = null,
  eventType,
  description,
  entityType = null,
  entityId = null,
  result = "SUCCESS",
  ipAddress = null,
} = {}) {
  try {
    if (!eventType || !description) return null;

    let ipHash = null;
    if (ipAddress && ipAddress !== "unknown") {
      try {
        ipHash = hashIp(ipAddress);
      } catch {
        ipHash = null;
      }
    }

    return await prisma.auditLog.create({
      data: {
        user_id: userId || null,
        event_type: String(eventType).slice(0, 80),
        description: redactSecrets(description),
        entity_type: entityType ? String(entityType).slice(0, 80) : null,
        entity_id: entityId ? String(entityId).slice(0, 100) : null,
        result: String(result || "SUCCESS").toUpperCase().slice(0, 30),
        ip_hash: ipHash,
      },
    });
  } catch (err) {
    console.error("[AuditLog] Falha ao gravar log de auditoria:", err?.message);
    return null;
  }
}

export async function listAuditLogs({
  userId,
  eventType = "",
  result = "",
  page = 1,
  pageSize = 25,
} = {}) {
  if (!userId) throw new Error("userId é obrigatório para consultar auditoria.");

  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 25));

  const where = {
    OR: [{ user_id: userId }, { user_id: null }],
  };
  if (eventType) where.event_type = eventType;
  if (result) where.result = result;

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { created_at: "desc" },
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / safePageSize)),
    },
  };
}
