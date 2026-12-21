/**
 * Constrói os parâmetros de query compactos e específicos de cada plataforma
 * (mantendo a URL completa abaixo do limite de 255 caracteres exigido por redes como Netvork/Webvork).
 */
export function getPlatformMacroTemplate(
  slug,
  clickIdParam = "cid",
  customMapping = null
) {
  const cParam = clickIdParam === "click_id" ? "cid" : clickIdParam || "cid";

  switch (slug) {
    case "clickbank":
      return "";
    case "digistore24":
      return `&${cParam}={custom}&transaction_id={transaction_id}&amount={amount}&currency={currency}&billing_status={billing_status}&sha_sign={sha_sign}`;
    case "buygoods":
      return `&${cParam}={SUBID}&order_id={ORDERID}&amount={COMMISSION_AMOUNT}&product={PRODUCT_CODENAME}`;
    case "maxweb":
      return `&${cParam}={SUBID2}&txid={ORDERID}&payout={COMMISSION_AMOUNT}`;
    case "terra-leads":
      return `&${cParam}={sub_id_1}&lead_id={lead_id}&payment={payment}&currency={currency}&status={status}`;
    case "dr-cash":
      return `&${cParam}={sub1}&uuid={uuid}&payment={payment}&status={status}`;
    case "kma-biz":
      return `&${cParam}={data1}&orderid={orderid}&sum={sum}&status={status}`;
    case "netvork":
    case "webvork":
      return `&${cParam}={utm_content}&lead_guid={lead_guid}&status_lead={status_lead}&money={money}&cy={currency}&utm_source={utm_source}&utm_medium={utm_medium}&utm_campaign={utm_campaign}&utm_term={utm_term}`;
    case "cpaget":
      return `&${cParam}={sub1}&convid={convid}&status={status}&money={money}&currency={currency}&offer={offer}&date={date}`;
    case "ezzaf": {
      const m = customMapping && typeof customMapping === "object" ? customMapping : {};
      const cid = m.click_id || "sub1";
      const tx = m.transaction_id || "lead_id";
      const amt = m.sale_amount || "payout";
      const curr = m.currency || "currency";
      const st = m.sale_status || "status";
      return `&${cParam}={${cid}}&${tx}={${tx}}&${amt}={${amt}}&${curr}={${curr}}&${st}={${st}}`;
    }
    case "custom":
    default: {
      const m = customMapping && typeof customMapping === "object" ? customMapping : {};
      const cid = m.click_id || cParam;
      const tx = m.transaction_id || "txid";
      const amt = m.sale_amount || "amount";
      const curr = m.currency || "currency";
      const st = m.sale_status || "status";
      return `&${cid}={${cid}}&${tx}={${tx}}&${amt}={${amt}}&${curr}={${curr}}&${st}={${st}}`;
    }
  }
}
