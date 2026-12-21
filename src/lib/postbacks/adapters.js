import crypto from "crypto";

/**
 * Normaliza os status recebidos das plataformas para o padrão interno:
 * APPROVED | PENDING | REFUNDED | CANCELLED | REJECTED
 */
export function normalizeSaleStatus(rawStatus) {
  if (rawStatus === null || rawStatus === undefined) return "APPROVED";
  const s = String(rawStatus).trim().toLowerCase();

  if (
    [
      "approved",
      "approve",
      "accept",
      "accepted",
      "confirm",
      "confirmed",
      "sale",
      "bill",
      "test_sale",
      "paying",
      "completed",
      "on_payment",
      "paid",
      "1",
    ].includes(s)
  ) {
    return "APPROVED";
  }

  if (["new", "created", "lead", "pending", "hold", "waiting", "unpaid", "reminding", "valid", "cart", "2"].includes(s)) {
    return "PENDING";
  }

  if (["rfnd", "refund", "refunded", "chargeback", "cgbk"].includes(s)) {
    return "REFUNDED";
  }

  if (["aborted", "cancel", "cancelled", "canceled"].includes(s)) {
    return "CANCELLED";
  }

  if (["trash", "reject", "rejected", "declined", "failed", "invalid", "3"].includes(s)) {
    return "REJECTED";
  }

  return "PENDING";
}

function parseAmount(val) {
  if (val === null || val === undefined || val === "") return 0;
  const num = Number(String(val).replace(",", "."));
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

function parseSaleDate(rawDate) {
  if (!rawDate) return new Date();
  const str = String(rawDate).trim();
  if (/^\d{10}$/.test(str)) {
    return new Date(Number(str) * 1000);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function pickFirst(payload, keys) {
  for (const key of keys) {
    if (!key) continue;
    const val = payload[key];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return null;
}

/**
 * Descriptografa payload INS do ClickBank (AES-256-CBC).
 */
function decryptClickBankNotification(notificationBase64, ivBase64, secretKey) {
  const keyHex = crypto
    .createHash("sha1")
    .update(secretKey)
    .digest("hex")
    .substring(0, 32);

  const keyBuf = Buffer.from(keyHex, "utf8");
  const ivBuf = Buffer.from(ivBase64, "base64");
  const encryptedBuf = Buffer.from(notificationBase64, "base64");

  const decipher = crypto.createDecipheriv("aes-256-cbc", keyBuf, ivBuf);
  let decrypted = decipher.update(encryptedBuf);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return JSON.parse(decrypted.toString("utf8"));
}

/**
 * Verifica assinatura sha_sign do Digistore24 (SHA-512).
 */
function verifyDigistoreShaSign(payload, passphrase) {
  const incomingSign = payload.sha_sign;
  if (!incomingSign || !passphrase) return false;

  const keys = Object.keys(payload)
    .filter((k) => k !== "sha_sign" && payload[k] !== undefined && payload[k] !== "")
    .sort();

  let baseString = "";
  for (const k of keys) {
    baseString += `${k}=${payload[k]}${passphrase}`;
  }

  const expected = crypto
    .createHash("sha512")
    .update(baseString)
    .digest("hex")
    .toUpperCase();

  const incomingUpper = String(incomingSign).toUpperCase();
  if (expected.length !== incomingUpper.length) return false;

  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(incomingUpper, "utf8")
  );
}

/**
 * Constrói os parâmetros de query específicos de cada plataforma
 * utilizando os macros oficiais da rede selecionada.
 */
export function getPlatformMacroTemplate(
  slug,
  clickIdParam = "click_id",
  customMapping = null
) {
  switch (slug) {
    case "clickbank":
      return ""; // ClickBank INS envia POST JSON criptografado (notification + iv) para a URL base
    case "digistore24":
      return `&${clickIdParam}={custom}&transaction_id={transaction_id}&amount={amount}&currency={currency}&billing_status={billing_status}&product_name={product_name}&sha_sign={sha_sign}`;
    case "buygoods":
      return `&${clickIdParam}={SUBID}&order_id={ORDERID}&amount={COMMISSION_AMOUNT}&product={PRODUCT_CODENAME}`;
    case "maxweb":
      return `&${clickIdParam}={SUBID2}&txid={ORDERID}&payout={COMMISSION_AMOUNT}&product={PRODUCT_CODENAME}`;
    case "terra-leads":
      return `&${clickIdParam}={sub_id_1}&lead_id={lead_id}&payment={payment}&currency={currency}&status={status}`;
    case "dr-cash":
      return `&${clickIdParam}={sub1}&uuid={uuid}&payment={payment}&status={status}`;
    case "kma-biz":
      return `&${clickIdParam}={data1}&orderid={orderid}&sum={sum}&status={status}`;
    case "netvork":
    case "webvork":
      return `&cid={utm_content}&lg={lead_guid}&st={status_lead}&m={money}&c={currency}&us={utm_source}&um={utm_medium}&uc={utm_campaign}&ut={utm_term}`;
    case "cpaget":
      return `&${clickIdParam}={sub1}&convid={convid}&status={status}&money={money}&currency={currency}&offer={offer}&date={date}`;
    case "ezzaf": {
      const m = customMapping && typeof customMapping === "object" ? customMapping : {};
      const cid = m.click_id || "sub1";
      const tx = m.transaction_id || "lead_id";
      const amt = m.sale_amount || "payout";
      const curr = m.currency || "currency";
      const st = m.sale_status || "status";
      return `&${clickIdParam}={${cid}}&${tx}={${tx}}&${amt}={${amt}}&${curr}={${curr}}&${st}={${st}}`;
    }
    case "custom":
    default: {
      const m = customMapping && typeof customMapping === "object" ? customMapping : {};
      const cid = m.click_id || clickIdParam || "click_id";
      const tx = m.transaction_id || "transaction_id";
      const amt = m.sale_amount || "sale_amount";
      const curr = m.currency || "currency";
      const st = m.sale_status || "sale_status";
      const prod = m.product_name || "product_name";
      return `&${cid}={${cid}}&${tx}={${tx}}&${amt}={${amt}}&${curr}={${curr}}&${st}={${st}}&${prod}={${prod}}`;
    }
  }
}

/**
 * Executa o adaptador específico da plataforma e devolve o formato interno padronizado.
 */
export function parsePlatformPostback({
  slug,
  payload,
  platformSecret = null,
  clickIdParam = "click_id",
  customMapping = {},
}) {
  const safeMapping = customMapping && typeof customMapping === "object" ? customMapping : {};

  // 1. ClickBank INS
  if (slug === "clickbank") {
    let data = payload;
    let signatureValid = false;

    if (payload.notification && payload.iv) {
      if (!platformSecret) {
        return {
          ok: false,
          signatureValid: false,
          error:
            "Payload ClickBank INS criptografado recebido, mas a Secret Key não está configurada.",
        };
      }
      try {
        data = decryptClickBankNotification(
          payload.notification,
          payload.iv,
          platformSecret
        );
        signatureValid = true;
      } catch {
        return {
          ok: false,
          signatureValid: false,
          error: "Falha ao descriptografar payload ClickBank INS (Secret Key ou IV inválido).",
        };
      }
    }

    const lineItem = Array.isArray(data.lineItems) ? data.lineItems[0] || {} : {};
    const trackingList = Array.isArray(data.trackingCodes) ? data.trackingCodes : [];

    const transactionId = pickFirst(data, ["receipt", "ctransreceipt", "transaction_id"]);
    const clickId =
      pickFirst(data, [clickIdParam, "cbtid", "tid", "subid"]) ||
      (trackingList[0] ? String(trackingList[0]).trim() : null);

    const amount = parseAmount(
      data.totalOrderAmount ?? lineItem.accountAmount ?? data.amount ?? data.sale_amount
    );

    return {
      ok: Boolean(transactionId),
      signatureValid,
      error: transactionId ? null : "receipt / ctransreceipt ausente no payload ClickBank.",
      normalized: {
        transaction_id: transactionId,
        click_id: clickId,
        sale_amount: amount,
        commission_amount: parseAmount(lineItem.accountAmount ?? amount),
        currency: (pickFirst(data, ["currency"]) || "USD").toUpperCase(),
        product_name:
          lineItem.productTitle ||
          lineItem.itemNo ||
          pickFirst(data, ["product_name", "itemNo"]) ||
          "Produto ClickBank",
        sale_status: normalizeSaleStatus(
          pickFirst(data, ["transactionType", "sale_status", "status"])
        ),
        sale_date: data.transactionTime ? new Date(data.transactionTime) : new Date(),
      },
    };
  }

  // 2. Digistore24 IPN
  if (slug === "digistore24") {
    let signatureValid = false;
    if (payload.sha_sign) {
      if (!platformSecret) {
        return {
          ok: false,
          signatureValid: false,
          error: "sha_sign recebido, mas a Passphrase SHA-512 não está configurada.",
        };
      }
      signatureValid = verifyDigistoreShaSign(payload, platformSecret);
      if (!signatureValid) {
        return {
          ok: false,
          signatureValid: false,
          error: "Assinatura sha_sign inválida.",
        };
      }
    }

    const transactionId = pickFirst(payload, ["transaction_id", "order_id"]);
    const clickId = pickFirst(payload, [clickIdParam, "custom", "click_id", "subid"]);
    const amount = parseAmount(
      payload.transaction_amount ?? payload.amount_brutto ?? payload.amount_netto ?? payload.amount
    );

    return {
      ok: Boolean(transactionId),
      signatureValid,
      error: transactionId ? null : "transaction_id ausente no IPN Digistore24.",
      normalized: {
        transaction_id: transactionId,
        click_id: clickId,
        sale_amount: amount,
        commission_amount: parseAmount(payload.affiliate_commission ?? amount),
        currency: (pickFirst(payload, ["currency"]) || "USD").toUpperCase(),
        product_name: pickFirst(payload, ["product_name", "product_id"]) || "Produto Digistore24",
        sale_status: normalizeSaleStatus(
          pickFirst(payload, ["billing_status", "event", "status"])
        ),
        sale_date: payload.transaction_date ? new Date(payload.transaction_date) : new Date(),
      },
    };
  }

  // 3. Adaptadores S2S padrão + Personalizado (mapeamento configurável)
  const clickKeys = [
    safeMapping.click_id,
    clickIdParam,
    "cid",
    "click_id",
    "subid",
    "aff_sub",
    "sub_id_1",
    "sub1",
    "data1",
    "SUBID",
    "SUBID2",
    "tid",
  ];

  const txKeys = [
    safeMapping.transaction_id,
    "lg",
    "convid",
    "lead_guid",
    "transaction_id",
    "txn_id",
    "txid",
    "order_id",
    "orderid",
    "ORDERID",
    "lead_id",
    "uuid",
  ];

  const amountKeys = [
    safeMapping.sale_amount,
    "m",
    "money",
    "sale_amount",
    "amount",
    "payout",
    "payment",
    "sum",
    "COMMISSION_AMOUNT",
    "revenue",
  ];

  const commissionKeys = [
    safeMapping.commission,
    "commission",
    "commission_amount",
    "COMMISSION_AMOUNT",
    "m",
    "money",
    "payout",
  ];

  const currencyKeys = [safeMapping.currency, "c", "cy", "currency", "curr"];
  const productKeys = [
    safeMapping.product_name,
    "product_name",
    "product",
    "PRODUCT_CODENAME",
    "offer_id",
    "offer",
  ];
  const statusKeys = [safeMapping.sale_status, "st", "status_lead", "sale_status", "status", "event"];
  const dateKeys = [safeMapping.sale_date, "sale_date", "created_at", "date"];

  const transactionId = pickFirst(payload, txKeys);
  const clickId = pickFirst(payload, clickKeys);
  const rawAmount = pickFirst(payload, amountKeys);
  const rawCommission = pickFirst(payload, commissionKeys);
  const rawDate = pickFirst(payload, dateKeys);

  return {
    ok: Boolean(transactionId),
    signatureValid: false,
    error: transactionId ? null : "Identificador da transação (transaction_id / order_id) não encontrado.",
    normalized: {
      transaction_id: transactionId,
      click_id: clickId,
      sale_amount: parseAmount(rawAmount),
      commission_amount: rawCommission !== null ? parseAmount(rawCommission) : parseAmount(rawAmount),
      currency: (pickFirst(payload, currencyKeys) || "USD").toUpperCase().slice(0, 10),
      product_name: pickFirst(payload, productKeys) || "Oferta de Afiliado",
      sale_status: normalizeSaleStatus(pickFirst(payload, statusKeys)),
      sale_date: parseSaleDate(rawDate),
    },
  };
}
