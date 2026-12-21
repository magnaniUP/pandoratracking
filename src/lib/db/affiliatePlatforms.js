import prisma from "@/lib/prisma";

/**
 * Catálogo oficial das plataformas de afiliados + Postback personalizado.
 * adapter_verified = true indica que o formato de parâmetros/autenticação foi validado em documentação oficial.
 * adapter_verified = false indica que requer conferência manual dos macros no painel da rede.
 */
export const DEFAULT_AFFILIATE_PLATFORMS = [
  {
    name: "ClickBank",
    slug: "clickbank",
    description:
      "Instant Notification Service (INS) via HTTP POST com payload AES-256-CBC (notification + iv) e suporte a ctransreceipt/tid.",
    adapter_verified: true,
    supported_methods: "POST",
  },
  {
    name: "Digistore24",
    slug: "digistore24",
    description:
      "IPN via POST/GET com assinatura SHA-512 (sha_sign), transaction_id, billing_status e parâmetro custom.",
    adapter_verified: true,
    supported_methods: "POST,GET",
  },
  {
    name: "BuyGoods",
    slug: "buygoods",
    description:
      "Postback S2S via GET com macros {SUBID}/{SUBID2}, {ORDERID}, {COMMISSION_AMOUNT} e {PRODUCT_CODENAME}.",
    adapter_verified: true,
    supported_methods: "GET",
  },
  {
    name: "MaxWeb",
    slug: "maxweb",
    description:
      "Postback S2S via GET com macros {SUBID2}/{subid}, {ORDERID} e {COMMISSION_AMOUNT}.",
    adapter_verified: true,
    supported_methods: "GET",
  },
  {
    name: "Terra Leads",
    slug: "terra-leads",
    description:
      "Postback S2S via GET/POST com macros {sub_id_1}, {lead_id}, {payment}, {currency} e {status}.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
  {
    name: "Dr.Cash",
    slug: "dr-cash",
    description:
      "Postback S2S via GET/POST com macros {sub1}, {uuid}/{lead_id}, {payment} e {status}.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
  {
    name: "Netvork",
    slug: "netvork",
    description:
      "Postback S2S via GET/POST com macros {lead_guid}, {status_lead}, {money}, {currency} (cy) e parâmetros {utm_*}.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
  {
    name: "Webvork",
    slug: "webvork",
    description:
      "Postback S2S via GET/POST com macros {lead_guid}, {status_lead}, {money}, {currency} (cy) e parâmetros {utm_*}.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
  {
    name: "CPAGet (CPAgetti)",
    slug: "cpaget",
    description:
      "Postback S2S via GET/POST com macros {convid}, {sub1}..{sub5}, {money}, {currency}, {offer}, {date} (unixtime) e {status}.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
  {
    name: "KMA.biz",
    slug: "kma-biz",
    description:
      "Postback S2S (KissMyAds / KMA.biz) via GET/POST com macros {data1}, {orderid}, {sum} e {status}.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
  {
    name: "EZZAF",
    slug: "ezzaf",
    description:
      "Postback S2S via GET/POST com macros {click_id}, {order_id}, {publisher_order_id}, {extra_id_1}, {extra_id_2} e {payout}.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
  {
    name: "Postback personalizado",
    slug: "custom",
    description:
      "Configuração flexível via GET/POST com mapeamento manual de transaction_id, click_id/subid/aff_sub, valor, moeda e status.",
    adapter_verified: true,
    supported_methods: "GET,POST",
  },
];

export async function getAffiliatePlatforms() {
  return prisma.affiliatePlatform.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
  });
}

export async function getAffiliatePlatformBySlug(slug) {
  if (!slug) return null;
  return prisma.affiliatePlatform.findUnique({
    where: { slug },
  });
}

/**
 * Popula todas as plataformas padrão de forma idempotente.
 * Atualiza slugs antigos (terraleads -> terra-leads, drcash -> dr-cash) sem quebrar FKs existentes.
 */
export async function seedDefaultAffiliatePlatforms() {
  // Migração segura de slugs legados da Etapa 2, se existirem
  const legacyMappings = [
    ["terraleads", "terra-leads"],
    ["drcash", "dr-cash"],
  ];

  for (const [oldSlug, newSlug] of legacyMappings) {
    const oldPlat = await prisma.affiliatePlatform.findUnique({
      where: { slug: oldSlug },
    });
    const newPlat = await prisma.affiliatePlatform.findUnique({
      where: { slug: newSlug },
    });
    if (oldPlat && !newPlat) {
      await prisma.affiliatePlatform.update({
        where: { id: oldPlat.id },
        data: { slug: newSlug },
      });
    }
  }

  const results = [];
  for (const plat of DEFAULT_AFFILIATE_PLATFORMS) {
    const upserted = await prisma.affiliatePlatform.upsert({
      where: { slug: plat.slug },
      update: {
        name: plat.name,
        description: plat.description,
        adapter_verified: plat.adapter_verified,
        supported_methods: plat.supported_methods,
      },
      create: {
        name: plat.name,
        slug: plat.slug,
        description: plat.description,
        adapter_verified: plat.adapter_verified,
        supported_methods: plat.supported_methods,
        status: "ACTIVE",
      },
    });
    results.push(upserted);
  }

  return results;
}
