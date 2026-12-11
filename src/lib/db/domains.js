import prisma from "@/lib/prisma";
import { assertResourceOwnership } from "@/lib/auth/session";
import { normalizeAndValidateDomain } from "@/lib/tracking/validators";

/**
 * Operações de Banco de Dados: Domínios (Domains)
 * Isolamento obrigatório por user_id.
 */

export async function getDomains({ userId } = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para listar domínios.");
  }

  return prisma.domain.findMany({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
    include: {
      _count: {
        select: { tracking_links: true },
      },
    },
  });
}

export async function createDomain({ userId, domainName }) {
  if (!userId) {
    throw new Error("userId é obrigatório para cadastrar domínio.");
  }

  const validation = normalizeAndValidateDomain(domainName);
  if (!validation.valid) {
    const err = new Error(validation.error);
    err.statusCode = 400;
    throw err;
  }

  const existing = await prisma.domain.findFirst({
    where: {
      user_id: userId,
      domain_name: validation.domainName,
    },
    select: { id: true },
  });

  if (existing) {
    const err = new Error("Este domínio já está cadastrado na sua conta.");
    err.statusCode = 409;
    throw err;
  }

  // Nunca marca como VERIFIED sem verificação real de DNS/SSL
  return prisma.domain.create({
    data: {
      user_id: userId,
      domain_name: validation.domainName,
      status: "PENDING_VERIFICATION",
      dns_verified: false,
      ssl_enabled: false,
    },
    include: {
      _count: {
        select: { tracking_links: true },
      },
    },
  });
}

export async function updateDomain({ id, userId, domainName, status }) {
  if (!id || !userId) {
    throw new Error("ID e userId são obrigatórios para atualizar domínio.");
  }

  const existing = await prisma.domain.findUnique({
    where: { id },
    select: { id: true, user_id: true, domain_name: true, dns_verified: true },
  });

  if (!existing) {
    const err = new Error("Domínio não encontrado.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  const updateData = {};

  if (domainName !== undefined) {
    const validation = normalizeAndValidateDomain(domainName);
    if (!validation.valid) {
      const err = new Error(validation.error);
      err.statusCode = 400;
      throw err;
    }

    if (validation.domainName !== existing.domain_name) {
      const duplicate = await prisma.domain.findFirst({
        where: {
          user_id: userId,
          domain_name: validation.domainName,
          NOT: { id },
        },
        select: { id: true },
      });
      if (duplicate) {
        const err = new Error("Você já possui outro domínio com este nome.");
        err.statusCode = 409;
        throw err;
      }

      updateData.domain_name = validation.domainName;
      // Alterar o nome do domínio invalida qualquer verificação anterior
      updateData.dns_verified = false;
      updateData.ssl_enabled = false;
      updateData.status = "PENDING_VERIFICATION";
    }
  }

  if (status !== undefined) {
    // Impede marcar como VERIFIED manualmente sem comprovação técnica
    if (status === "INACTIVE") {
      updateData.status = "INACTIVE";
    } else if (status === "PENDING_VERIFICATION") {
      updateData.status = "PENDING_VERIFICATION";
    }
  }

  return prisma.domain.update({
    where: { id },
    data: updateData,
    include: {
      _count: {
        select: { tracking_links: true },
      },
    },
  });
}

export async function deleteDomain({ id, userId }) {
  if (!id || !userId) {
    throw new Error("ID e userId são obrigatórios para excluir domínio.");
  }

  const existing = await prisma.domain.findUnique({
    where: { id },
    select: { id: true, user_id: true },
  });

  if (!existing) {
    const err = new Error("Domínio não encontrado.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  return prisma.domain.delete({
    where: { id },
  });
}
