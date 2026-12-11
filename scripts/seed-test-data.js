const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  // Busca o primeiro usuário confirmado em auth.users (priorizando usuario.a@teste.com)
  const users = await prisma.$queryRaw`
    SELECT id::text, email
    FROM auth.users
    ORDER BY (email = 'usuario.a@teste.com') DESC, created_at ASC
    LIMIT 1
  `;

  if (!users || users.length === 0) {
    throw new Error(
      "Nenhum usuário encontrado em auth.users. Crie uma conta em /login antes de rodar o seed."
    );
  }

  const targetUser = users[0];
  const userId = targetUser.id;
  console.log(`Populando dados de teste para: ${targetUser.email} (${userId})`);

  // 1. Plataformas de afiliados (catálogo global)
  const clickbank = await prisma.affiliatePlatform.upsert({
    where: { slug: "clickbank" },
    update: {},
    create: {
      name: "ClickBank",
      slug: "clickbank",
      description: "Marketplace internacional de infoprodutos e suplementos",
      status: "ACTIVE",
    },
  });

  const buygoods = await prisma.affiliatePlatform.upsert({
    where: { slug: "buygoods" },
    update: {},
    create: {
      name: "BuyGoods",
      slug: "buygoods",
      description: "Rede internacional de ofertas nutra e saúde",
      status: "ACTIVE",
    },
  });

  const digistore = await prisma.affiliatePlatform.upsert({
    where: { slug: "digistore24" },
    update: {},
    create: {
      name: "Digistore24",
      slug: "digistore24",
      description: "Plataforma global de afiliados",
      status: "ACTIVE",
    },
  });

  // 2. Campanhas do usuário
  const campGoogle = await prisma.campaign.create({
    data: {
      user_id: userId,
      name: "Search EUA — Sugar Defender",
      product_name: "Sugar Defender",
      affiliate_platform_id: clickbank.id,
      traffic_source: "Google Ads",
      destination_url: "https://hop.clickbank.net/?vendor=sugardef",
      status: "ACTIVE",
    },
  });

  const campMeta = await prisma.campaign.create({
    data: {
      user_id: userId,
      name: "Meta Reels — ProDentim",
      product_name: "ProDentim",
      affiliate_platform_id: buygoods.id,
      traffic_source: "Meta Ads",
      destination_url: "https://buygoods.com/prodentim",
      status: "ACTIVE",
    },
  });

  const campNative = await prisma.campaign.create({
    data: {
      user_id: userId,
      name: "Native Taboola — Mitolyn",
      product_name: "Mitolyn",
      affiliate_platform_id: digistore.id,
      traffic_source: "Taboola",
      destination_url: "https://digistore24.com/mitolyn",
      status: "ACTIVE",
    },
  });

  const now = new Date();
  const daysAgo = (d, hour = 14) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 15, 0, 0);
    return dt;
  };

  // 3. Cliques nos últimos 7 dias
  const createdClicks = [];
  const clickConfigs = [
    { camp: campGoogle, count: 24, gclid: "gclid_test_", fbclid: null, utm: "google_ads" },
    { camp: campMeta, count: 16, gclid: null, fbclid: "fbclid_test_", utm: "meta_ads" },
    { camp: campNative, count: 10, gclid: null, fbclid: null, utm: "taboola" },
  ];

  let idx = 1;
  for (const cfg of clickConfigs) {
    for (let i = 0; i < cfg.count; i++) {
      const dayOffset = i % 7;
      const click = await prisma.click.create({
        data: {
          user_id: userId,
          campaign_id: cfg.camp.id,
          click_id: `clk_seed_${Date.now()}_${idx}`,
          gclid: cfg.gclid ? `${cfg.gclid}${idx}` : null,
          fbclid: cfg.fbclid ? `${cfg.fbclid}${idx}` : null,
          utm_source: cfg.utm,
          utm_medium: "cpc",
          clicked_at: daysAgo(dayOffset, 9 + (i % 10)),
        },
      });
      createdClicks.push({ click, camp: cfg.camp });
      idx++;
    }
  }

  // 4. Vendas + ConversionLogs (status Google Ads)
  const salesSpecs = [
    {
      camp: campGoogle,
      platform: clickbank,
      click: createdClicks[0].click,
      product: "Sugar Defender (3 Potes)",
      amount: 147.0,
      status: "APPROVED",
      gadsStatus: "SENT",
      day: 0,
    },
    {
      camp: campGoogle,
      platform: clickbank,
      click: createdClicks[1].click,
      product: "Sugar Defender (6 Potes)",
      amount: 234.5,
      status: "APPROVED",
      gadsStatus: "SENT",
      day: 1,
    },
    {
      camp: campMeta,
      platform: buygoods,
      click: createdClicks[25].click,
      product: "ProDentim (3 Potes)",
      amount: 138.0,
      status: "APPROVED",
      gadsStatus: "PENDING",
      day: 2,
    },
    {
      camp: campGoogle,
      platform: clickbank,
      click: createdClicks[3].click,
      product: "Sugar Defender (1 Pote)",
      amount: 69.0,
      status: "APPROVED",
      gadsStatus: "SENT",
      day: 3,
    },
    {
      camp: campNative,
      platform: digistore,
      click: createdClicks[41].click,
      product: "Mitolyn (3 Potes)",
      amount: 156.0,
      status: "APPROVED",
      gadsStatus: "NOT_SENT",
      day: 4,
    },
    {
      camp: campMeta,
      platform: buygoods,
      click: createdClicks[28].click,
      product: "ProDentim (1 Pote)",
      amount: 62.0,
      status: "PENDING",
      gadsStatus: "PENDING",
      day: 5,
    },
    {
      camp: campGoogle,
      platform: clickbank,
      click: createdClicks[5].click,
      product: "Sugar Defender (3 Potes)",
      amount: 147.0,
      status: "APPROVED",
      gadsStatus: "FAILED",
      day: 6,
    },
  ];

  for (let i = 0; i < salesSpecs.length; i++) {
    const s = salesSpecs[i];
    const sale = await prisma.sale.create({
      data: {
        user_id: userId,
        campaign_id: s.camp.id,
        click_id: s.click.click_id,
        affiliate_platform_id: s.platform.id,
        transaction_id: `TXN_SEED_${Date.now()}_${i + 1}`,
        product_name: s.product,
        sale_amount: s.amount,
        currency: "USD",
        sale_status: s.status,
        sale_date: daysAgo(s.day, 15 + (i % 5)),
      },
    });

    if (s.gadsStatus !== "NOT_SENT") {
      await prisma.conversionLog.create({
        data: {
          user_id: userId,
          sale_id: sale.id,
          conversion_status: s.gadsStatus,
          attempts: s.gadsStatus === "SENT" ? 1 : 0,
          last_attempt_at: s.gadsStatus === "SENT" ? new Date() : null,
        },
      });
    }
  }

  console.log(
    `Seed concluído: 3 campanhas, ${createdClicks.length} cliques e ${salesSpecs.length} vendas criados para ${targetUser.email}.`
  );
}

main()
  .catch((err) => {
    console.error("Erro no seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
