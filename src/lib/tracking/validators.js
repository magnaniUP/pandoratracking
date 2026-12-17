import crypto from "crypto";
import { resolveAppBaseUrl } from "@/lib/url";

/**
 * Valida e normaliza um nome de domínio (ex: track.meudominio.com).
 */
export function normalizeAndValidateDomain(rawDomain) {
  if (!rawDomain || typeof rawDomain !== "string") {
    return { valid: false, error: "Informe o nome do domínio." };
  }

  let cleaned = rawDomain.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//i, "");
  cleaned = cleaned.split("/")[0].split("?")[0].split("#")[0];

  if (!cleaned || cleaned.length > 255) {
    return { valid: false, error: "Nome de domínio inválido." };
  }

  const isLocalhost = /^localhost(:\d{2,5})?$/.test(cleaned);
  const isHostname =
    /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{2,5})?$/.test(cleaned) &&
    !cleaned.includes("..");

  if (!isLocalhost && !isHostname) {
    return {
      valid: false,
      error:
        "Formato de domínio inválido. Exemplo válido: track.seudominio.com",
    };
  }

  return { valid: true, domainName: cleaned };
}

/**
 * Valida a URL de destino para evitar open redirects, protocolos maliciosos
 * (javascript:, data:, file:, etc.) e URLs malformadas.
 */
export function validateDestinationUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "Informe a URL de destino." };
  }

  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) {
    return { valid: false, error: "URL de destino excede o limite permitido." };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: "URL de destino inválida. Inclua http:// ou https://.",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      valid: false,
      error: "A URL de destino deve usar protocolo http:// ou https://.",
    };
  }

  if (!parsed.hostname) {
    return { valid: false, error: "Hostname da URL de destino inválido." };
  }

  return { valid: true, url: parsed.toString() };
}

/**
 * Gera um código curto URL-safe criptograficamente aleatório.
 */
export function generateTrackingCode() {
  return crypto.randomBytes(6).toString("base64url");
}

/**
 * Gera um click_id único para rastreamento de cliques e atribuição.
 */
export function generateClickId() {
  return `clk_${crypto.randomBytes(10).toString("hex")}`;
}

/**
 * Modo A — Link com parâmetros:
 * Adiciona parâmetros UTM à URL original preservando parâmetros já existentes
 * e fragmentos (#hash), sem duplicar chaves existentes e codificando corretamente.
 */
export function buildParameterizedUrl(
  originalUrl,
  { utmSource, utmMedium, utmCampaign, utmContent, utmTerm, trackingCode } = {}
) {
  let parsed;
  try {
    parsed = new URL(originalUrl);
  } catch {
    return originalUrl || "";
  }

  const entries = [
    ["utm_source", utmSource],
    ["utm_medium", utmMedium],
    ["utm_campaign", utmCampaign],
    ["utm_content", utmContent],
    ["utm_term", utmTerm],
    ["pt_code", trackingCode],
  ];

  for (const [key, val] of entries) {
    const cleaned = val ? String(val).trim() : "";
    if (cleaned && !parsed.searchParams.has(key)) {
      parsed.searchParams.set(key, cleaned);
    }
  }

  return parsed.toString();
}

/**
 * Modo B — Link rastreável:
 * Usa domínio personalizado se selecionado; caso contrário, preserva o domínio
 * original da presell adicionando os parâmetros de rastreamento (pt_code + UTMs).
 */
export function buildTrackingUrl({
  domainName,
  trackingCode,
  campaignDestinationUrl,
  fallbackUrl,
  utmSource,
  utmMedium,
  utmCampaign,
  utmContent,
  utmTerm,
  appOrigin,
}) {
  if (domainName) {
    const isLocal = domainName.startsWith("localhost");
    const protocol = isLocal ? "http" : "https";
    return `${protocol}://${domainName}/r/${trackingCode}`;
  }

  const presellUrl = fallbackUrl || campaignDestinationUrl;
  if (presellUrl) {
    return buildParameterizedUrl(presellUrl, {
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      trackingCode,
    });
  }

  const base = resolveAppBaseUrl(appOrigin);
  return `${base}/r/${trackingCode}`;
}
