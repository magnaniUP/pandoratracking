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

export function formatSaleTelegramMessage(sale, eventType) {
  const header = EVENT_HEADERS[eventType] || `🔔 ATUALIZAÇÃO DE VENDA (${eventType})`;
  const currency = (sale.currency || "USD").toUpperCase();
  const formattedAmount = formatSaleMoney(sale.sale_amount, currency);

  const lines = [
    header,
    "",
    `Produto: ${sale.product_name || "—"}`,
    `Plataforma: ${sale.affiliate_platform?.name || "—"}`,
    `Campanha: ${sale.campaign?.name || "Não atribuída"}`,
    `Valor: ${formattedAmount}`,
    `Moeda: ${currency}`,
    `Transaction ID: ${sale.transaction_id}`,
    `Data: ${formatSaleDate(sale.sale_date)}`,
    "",
    "PandoraTracking",
  ];

  return lines.join("\n");
}
