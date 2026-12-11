/**
 * Modelos de mensagens do Telegram utilizando exclusivamente dados reais do banco.
 */

const EVENT_HEADERS = {
  APPROVED: "🎉 NOVA VENDA APROVADA",
  PENDING: "⏳ VENDA PENDENTE",
  REFUNDED: "↩️ VENDA REEMBOLSADA",
  CANCELLED: "❌ VENDA CANCELADA",
  REJECTED: "🚫 VENDA RECUSADA",
};

const LEAD_STATUS_LABELS = {
  APPROVED: "Aprovada (Venda confirmada)",
  PENDING: "Pendente (Aguardando confirmação)",
  REFUNDED: "Reembolsada",
  CANCELLED: "Cancelada",
  REJECTED: "Recusada",
  CHARGEBACK: "Chargeback",
};

function formatSaleMoney(amount, currency = "USD") {
  const num = Number(amount) || 0;
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: currency || "USD",
    }).format(num);
  } catch {
    return `${currency || "USD"} ${num.toFixed(2)}`;
  }
}

function formatSaleDate(dateValue) {
  if (!dateValue) return "—";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

function parseRawPayload(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function detectDevice(userAgent) {
  if (!userAgent) return "Não identificado";
  const ua = String(userAgent).toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/.test(ua)) return "tablet";
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

function extractOrigin(click, campaign, rawPayload) {
  if (click?.referrer) {
    try {
      return new URL(click.referrer).hostname.replace(/^www\./, "");
    } catch {
      return click.referrer;
    }
  }
  if (rawPayload?.us && !/^\{.+\}$/.test(String(rawPayload.us))) {
    return String(rawPayload.us);
  }
  if (rawPayload?.utm_source && !/^\{.+\}$/.test(String(rawPayload.utm_source))) {
    return String(rawPayload.utm_source);
  }
  if (click?.utm_source) return click.utm_source;
  if (campaign?.traffic_source) return campaign.traffic_source;
  return "Não identificada";
}

function resolveMatchType(click, rawPayload) {
  const rawMatch = String(
    rawPayload?.matchtype || rawPayload?.match_type || click?.utm_term || ""
  )
    .trim()
    .toLowerCase();
  if (!rawMatch || /^\{.+\}$/.test(rawMatch)) return "—";
  if (rawMatch === "e" || rawMatch === "exact") return "Exata";
  if (rawMatch === "p" || rawMatch === "phrase") return "Frase";
  if (rawMatch === "b" || rawMatch === "broad") return "Ampla";
  return rawMatch;
}

export function formatSaleTelegramMessage(
  sale,
  eventType,
  { googleConnection = null } = {}
) {
  const header =
    EVENT_HEADERS[eventType] || `🔔 ATUALIZAÇÃO DE VENDA (${eventType})`;
  const platformName = sale.affiliate_platform?.name || "Plataforma";
  const currency = (sale.currency || "USD").toUpperCase();
  const formattedAmount = formatSaleMoney(sale.sale_amount, currency);
  const rawPayload = parseRawPayload(sale.raw_payload);

  const rawStatus =
    rawPayload.st ||
    rawPayload.status_lead ||
    rawPayload.status ||
    rawPayload.billing_status ||
    "";
  const cleanRawStatus = rawStatus
    ? /^\{.+\}$/.test(String(rawStatus))
      ? ` (teste sem substituição da macro ${rawStatus})`
      : ` (${rawStatus})`
    : "";
  const leadState = `${
    LEAD_STATUS_LABELS[eventType] || eventType
  }${cleanRawStatus}`;

  const actionVerb =
    eventType === "APPROVED"
      ? `Nova venda na ${platformName}`
      : eventType === "PENDING"
      ? `Lead pendente na ${platformName}`
      : eventType === "REFUNDED"
      ? `Reembolso na ${platformName}`
      : `Atualização na ${platformName}`;

  const device = detectDevice(sale.click?.user_agent);
  const country =
    sale.click?.country ||
    (rawPayload.country && !/^\{.+\}$/.test(String(rawPayload.country))
      ? String(rawPayload.country)
      : null) ||
    "Não identificado";
  const origin = extractOrigin(sale.click, sale.campaign, rawPayload);
  const conversionAction =
    sale.campaign?.google_conversion_action_id ||
    googleConnection?.feed_conversion_name ||
    googleConnection?.conversion_action_id ||
    "—";
  const gclid =
    sale.click?.gclid || sale.click?.gbraid || sale.click?.wbraid || "—";
  const matchType = resolveMatchType(sale.click, rawPayload);

  const lines = [
    header,
    actionVerb,
    "",
    `Estado do lead: ${leadState}`,
    `Produto: ${sale.product_name || "—"}`,
    `Plataforma: ${platformName}`,
    `Campanha: ${sale.campaign?.name || "Não atribuída"}`,
    `Valor: ${formattedAmount}`,
    `Moeda: ${currency}`,
    `Transaction ID: ${sale.transaction_id}`,
    `Data: ${formatSaleDate(sale.sale_date)}`,
    "",
    `Dispositivo: ${device}`,
    `País: ${country}`,
    `Origem: ${origin}`,
    `Ação de Conversão: ${conversionAction}`,
    `GCLID: ${gclid}`,
    `Tipo de Correspondência: ${matchType}`,
    "",
    "PandoraTracking",
  ];

  return lines.join("\n");
}
