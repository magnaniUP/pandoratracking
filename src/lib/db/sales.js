import prisma from "@/lib/prisma";

/**
 * Operações de Banco de Dados: Vendas (Sales)
 * Isolamento obrigatório por user_id em consultas privadas.
 */

export async function getSales({
  userId,
  campaign_id,
  affiliate_platform_id,
  sale_status,
  start_date,
  end_date,
  limit = 50,
  offset = 0,
} = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para listar vendas.");
  }

  const where = { user_id: userId };

  if (campaign_id) where.campaign_id = campaign_id;
  if (affiliate_platform_id) where.affiliate_platform_id = affiliate_platform_id;
  if (sale_status) where.sale_status = sale_status;

  if (start_date || end_date) {
    where.sale_date = {};
    if (start_date) where.sale_date.gte = new Date(start_date);
    if (end_date) where.sale_date.lte = new Date(end_date);
  }

  const [sales, total] = await Promise.all([
    prisma.sale.findMany({
      where,
      orderBy: { sale_date: "desc" },
      take: limit,
      skip: offset,
      include: {
        campaign: {
          select: { id: true, name: true, traffic_source: true },
        },
        affiliate_platform: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
    prisma.sale.count({ where }),
  ]);

  return { sales, total };
}

export async function getSaleById(id, userId) {
  if (!id || !userId) return null;

  return prisma.sale.findFirst({
    where: { id, user_id: userId },
    include: {
      campaign: true,
      affiliate_platform: true,
      click: true,
      conversion_logs: {
        orderBy: { created_at: "desc" },
      },
      notification_logs: {
        orderBy: { created_at: "desc" },
      },
    },
  });
}

export async function createSale(data) {
  const {
    user_id,
    campaign_id,
    click_id,
    affiliate_platform_id,
    transaction_id,
    product_name,
    sale_amount,
    currency = "USD",
    sale_status = "APPROVED",
    sale_date = new Date(),
    raw_payload,
  } = data;

  if (!campaign_id || !affiliate_platform_id || !transaction_id || !product_name || sale_amount === undefined) {
    throw new Error("Campos obrigatórios ausentes para registro de venda.");
  }

  let ownerId = user_id || null;
  if (!ownerId) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaign_id },
      select: { user_id: true },
    });
    ownerId = campaign?.user_id || null;
  }

  return prisma.sale.create({
    data: {
      user_id: ownerId,
      campaign_id,
      click_id: click_id || null,
      affiliate_platform_id,
      transaction_id: String(transaction_id).trim(),
      product_name: String(product_name).trim(),
      sale_amount: Number(sale_amount),
      currency: String(currency).toUpperCase().trim(),
      sale_status,
      sale_date: new Date(sale_date),
      raw_payload: raw_payload ? String(raw_payload) : null,
    },
  });
}

export async function getSalesSummary({ userId, start_date, end_date } = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para consultar resumo de vendas.");
  }

  const where = {
    user_id: userId,
    sale_status: "APPROVED",
  };

  if (start_date || end_date) {
    where.sale_date = {};
    if (start_date) where.sale_date.gte = new Date(start_date);
    if (end_date) where.sale_date.lte = new Date(end_date);
  }

  const aggregates = await prisma.sale.aggregate({
    where,
    _count: { id: true },
    _sum: { sale_amount: true },
    _avg: { sale_amount: true },
  });

  return {
    totalSales: aggregates._count.id || 0,
    totalRevenue: Number(aggregates._sum.sale_amount) || 0,
    averageTicket: Number(aggregates._avg.sale_amount) || 0,
  };
}
