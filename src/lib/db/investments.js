import prisma from "@/lib/prisma";
import { toDecimalNumber } from "@/lib/dashboard/metrics";

/**
 * Operações de Banco de Dados: Investimentos em Anúncios (AdInvestments)
 * Isolamento obrigatório por user_id em todas as consultas.
 */

export async function listInvestments({
  userId,
  campaignId,
  trafficSource,
  currency,
  startDate,
  endDate,
  page = 1,
  pageSize = 20,
} = {}) {
  if (!userId) {
    throw new Error("userId autenticado é obrigatório para listar investimentos.");
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 20));

  const where = { user_id: userId };
  if (campaignId) where.campaign_id = campaignId;
  if (trafficSource) where.traffic_source = trafficSource;
  if (currency) where.currency = String(currency).trim().toUpperCase();
  if (startDate || endDate) {
    where.investment_date = {};
    if (startDate) where.investment_date.gte = new Date(startDate);
    if (endDate) where.investment_date.lte = new Date(endDate);
  }

  const [rows, total, groupedByCurrency] = await Promise.all([
    prisma.adInvestment.findMany({
      where,
      orderBy: [{ investment_date: "desc" }, { created_at: "desc" }],
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
      include: {
        campaign: {
          select: {
            id: true,
            name: true,
            product_name: true,
            traffic_source: true,
          },
        },
      },
    }),
    prisma.adInvestment.count({ where }),
    prisma.adInvestment.groupBy({
      by: ["currency"],
      where,
      _sum: { amount: true },
      _count: { id: true },
    }),
  ]);

  const items = rows.map((row) => ({
    ...row,
    amount: toDecimalNumber(row.amount),
  }));

  const totalsByCurrency = {};
  for (const grp of groupedByCurrency) {
    const curr = String(grp.currency || "USD").toUpperCase();
    totalsByCurrency[curr] = toDecimalNumber(grp._sum.amount);
  }

  return {
    items,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / safePageSize)),
    },
    totalsByCurrency,
    currencies: Object.keys(totalsByCurrency).sort(),
  };
}

export async function createInvestment({
  userId,
  campaign_id = null,
  traffic_source,
  investment_date,
  amount,
  currency = "USD",
  notes = null,
  source_type = "MANUAL",
  external_reference = null,
} = {}) {
  if (!userId) {
    throw new Error("userId autenticado é obrigatório.");
  }

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error("O valor investido deve ser maior que zero.");
  }

  const cleanSource = String(traffic_source || "").trim();
  if (!cleanSource) {
    throw new Error("A origem de tráfego é obrigatória.");
  }

  const parsedDate = investment_date ? new Date(investment_date) : new Date();
  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Data do investimento inválida.");
  }

  let resolvedCampaignId = campaign_id ? String(campaign_id).trim() : null;
  if (resolvedCampaignId) {
    const campaign = await prisma.campaign.findFirst({
      where: { id: resolvedCampaignId, user_id: userId },
      select: { id: true },
    });
    if (!campaign) {
      throw new Error("Campanha selecionada não encontrada.");
    }
  } else {
    resolvedCampaignId = null;
  }

  const created = await prisma.adInvestment.create({
    data: {
      user_id: userId,
      campaign_id: resolvedCampaignId,
      traffic_source: cleanSource,
      investment_date: parsedDate,
      amount: numericAmount.toFixed(2),
      currency: String(currency || "USD").trim().toUpperCase(),
      notes: notes ? String(notes).trim() : null,
      source_type: String(source_type || "MANUAL").trim().toUpperCase(),
      external_reference: external_reference ? String(external_reference).trim() : null,
    },
    include: {
      campaign: {
        select: { id: true, name: true, traffic_source: true },
      },
    },
  });

  return {
    ...created,
    amount: toDecimalNumber(created.amount),
  };
}

export async function updateInvestment({
  id,
  userId,
  campaign_id,
  traffic_source,
  investment_date,
  amount,
  currency,
  notes,
} = {}) {
  if (!id || !userId) {
    throw new Error("ID e userId são obrigatórios para atualizar investimento.");
  }

  const existing = await prisma.adInvestment.findFirst({
    where: { id, user_id: userId },
    select: { id: true },
  });
  if (!existing) {
    throw new Error("Lançamento de investimento não encontrado.");
  }

  const data = {};

  if (campaign_id !== undefined) {
    if (!campaign_id) {
      data.campaign_id = null;
    } else {
      const campaign = await prisma.campaign.findFirst({
        where: { id: String(campaign_id).trim(), user_id: userId },
        select: { id: true },
      });
      if (!campaign) {
        throw new Error("Campanha selecionada não encontrada.");
      }
      data.campaign_id = campaign.id;
    }
  }

  if (traffic_source !== undefined) {
    const cleanSource = String(traffic_source || "").trim();
    if (!cleanSource) throw new Error("Origem de tráfego é obrigatória.");
    data.traffic_source = cleanSource;
  }

  if (investment_date !== undefined) {
    const parsedDate = new Date(investment_date);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new Error("Data do investimento inválida.");
    }
    data.investment_date = parsedDate;
  }

  if (amount !== undefined) {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new Error("O valor investido deve ser maior que zero.");
    }
    data.amount = numericAmount.toFixed(2);
  }

  if (currency !== undefined) {
    data.currency = String(currency || "USD").trim().toUpperCase();
  }

  if (notes !== undefined) {
    data.notes = notes ? String(notes).trim() : null;
  }

  const updated = await prisma.adInvestment.update({
    where: { id },
    data,
    include: {
      campaign: {
        select: { id: true, name: true, traffic_source: true },
      },
    },
  });

  return {
    ...updated,
    amount: toDecimalNumber(updated.amount),
  };
}

export async function deleteInvestment(id, userId) {
  if (!id || !userId) {
    throw new Error("ID e userId são obrigatórios para excluir investimento.");
  }

  const existing = await prisma.adInvestment.findFirst({
    where: { id, user_id: userId },
    select: { id: true },
  });
  if (!existing) {
    throw new Error("Lançamento de investimento não encontrado.");
  }

  await prisma.adInvestment.delete({ where: { id } });
  return { deleted: true, id };
}
