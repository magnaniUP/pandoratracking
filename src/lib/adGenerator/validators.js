/**
 * Regras de contagem de caracteres e validação para Google Ads Search.
 * Utiliza contagem de grafemas Unicode (Intl.Segmenter quando disponível, com fallback NFC)
 * para evitar divergências entre caracteres visuais/acentuados e unidades UTF-16 do JS.
 */

export const GOOGLE_ADS_LIMITS = {
  headline: 30,
  description: 90,
  sitelinkTitle: 25,
  sitelinkDescription1: 35,
  sitelinkDescription2: 35,
};

export const EXPECTED_COUNTS = {
  headlineGroup: 30,
  totalHeadlines: 90,
  descriptions: 30,
  sitelinks: 10,
};

let graphemeSegmenter = null;
if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
  try {
    graphemeSegmenter = new Intl.Segmenter("und", { granularity: "grapheme" });
  } catch {
    graphemeSegmenter = null;
  }
}

/**
 * Conta o número de caracteres visuais (grafemas) de acordo com o padrão do Google Ads.
 */
export function countAdCharacters(text) {
  if (text === null || text === undefined) return 0;
  const normalized = String(text).normalize("NFC");
  if (!normalized) return 0;

  if (graphemeSegmenter) {
    let count = 0;
    for (const _ of graphemeSegmenter.segment(normalized)) {
      count += 1;
    }
    return count;
  }

  return Array.from(normalized).length;
}

/**
 * Valida um único campo de texto contra seu limite máximo.
 */
export function validateTextField(text, maxLength, { allowEmpty = false } = {}) {
  const value = typeof text === "string" ? text.trim() : "";
  const length = countAdCharacters(value);
  const isEmpty = length === 0;
  const exceedsLimit = length > maxLength;
  const valid = (!isEmpty || allowEmpty) && !exceedsLimit;

  return {
    text: value,
    length,
    maxLength,
    remaining: maxLength - length,
    isEmpty,
    exceedsLimit,
    valid,
  };
}

export function extractOriginalText(item) {
  if (typeof item === "string") return item;
  if (item && typeof item === "object" && typeof item.original === "string") {
    return item.original;
  }
  return "";
}

export function extractPtText(item) {
  if (item && typeof item === "object" && typeof item.pt === "string") {
    return item.pt;
  }
  return "";
}

export function validateHeadline(item) {
  const originalCheck = validateTextField(
    extractOriginalText(item),
    GOOGLE_ADS_LIMITS.headline
  );
  const ptText = extractPtText(item);
  return {
    ...originalCheck,
    ...(ptText
      ? { ptCheck: validateTextField(ptText, GOOGLE_ADS_LIMITS.headline) }
      : {}),
  };
}

export function validateDescription(item) {
  const originalCheck = validateTextField(
    extractOriginalText(item),
    GOOGLE_ADS_LIMITS.description
  );
  const ptText = extractPtText(item);
  return {
    ...originalCheck,
    ...(ptText
      ? { ptCheck: validateTextField(ptText, GOOGLE_ADS_LIMITS.description) }
      : {}),
  };
}

export function validateSitelink(sitelink, allowedUrls = []) {
  const title = validateTextField(
    sitelink?.title,
    GOOGLE_ADS_LIMITS.sitelinkTitle
  );
  const description1 = validateTextField(
    sitelink?.description1,
    GOOGLE_ADS_LIMITS.sitelinkDescription1
  );
  const description2 = validateTextField(
    sitelink?.description2,
    GOOGLE_ADS_LIMITS.sitelinkDescription2
  );

  const rawUrl = typeof sitelink?.url === "string" ? sitelink.url.trim() : "";
  let urlValid = false;
  try {
    const parsed = new URL(rawUrl);
    urlValid = parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    urlValid = false;
  }

  const normalizedAllowed = new Set(
    (allowedUrls || []).map((u) => String(u).trim())
  );
  const isKnownUrl =
    normalizedAllowed.size === 0 || normalizedAllowed.has(rawUrl);

  return {
    title,
    description1,
    description2,
    url: rawUrl,
    urlValid,
    isKnownUrl,
    valid:
      title.valid &&
      description1.valid &&
      description2.valid &&
      urlValid,
  };
}

/**
 * Valida todo o conjunto gerado (90 títulos em 3 grupos, 30 descrições, 10 sitelinks).
 */
export function validateAdBundle(bundle, allowedUrls = []) {
  const group1 = Array.isArray(bundle?.headlines?.product)
    ? bundle.headlines.product
    : [];
  const group2 = Array.isArray(bundle?.headlines?.promotion)
    ? bundle.headlines.promotion
    : [];
  const group3 = Array.isArray(bundle?.headlines?.benefits)
    ? bundle.headlines.benefits
    : [];
  const descriptions = Array.isArray(bundle?.descriptions)
    ? bundle.descriptions
    : [];
  const sitelinks = Array.isArray(bundle?.sitelinks) ? bundle.sitelinks : [];

  const g1Checks = group1.map((t) => validateHeadline(t));
  const g2Checks = group2.map((t) => validateHeadline(t));
  const g3Checks = group3.map((t) => validateHeadline(t));
  const descChecks = descriptions.map((d) => validateDescription(d));
  const slChecks = sitelinks.map((s) => validateSitelink(s, allowedUrls));

  const invalidHeadlines = [
    ...g1Checks.map((c, i) => ({ group: "product", index: i, ...c })),
    ...g2Checks.map((c, i) => ({ group: "promotion", index: i, ...c })),
    ...g3Checks.map((c, i) => ({ group: "benefits", index: i, ...c })),
  ].filter((c) => !c.valid);

  const invalidDescriptions = descChecks
    .map((c, i) => ({ index: i, ...c }))
    .filter((c) => !c.valid);

  const invalidSitelinks = slChecks
    .map((c, i) => ({ index: i, ...c }))
    .filter((c) => !c.valid);

  const countsValid =
    group1.length === EXPECTED_COUNTS.headlineGroup &&
    group2.length === EXPECTED_COUNTS.headlineGroup &&
    group3.length === EXPECTED_COUNTS.headlineGroup &&
    descriptions.length === EXPECTED_COUNTS.descriptions &&
    sitelinks.length === EXPECTED_COUNTS.sitelinks;

  return {
    allValid:
      countsValid &&
      invalidHeadlines.length === 0 &&
      invalidDescriptions.length === 0 &&
      invalidSitelinks.length === 0,
    countsValid,
    counts: {
      product: group1.length,
      promotion: group2.length,
      benefits: group3.length,
      descriptions: descriptions.length,
      sitelinks: sitelinks.length,
    },
    invalidHeadlines,
    invalidDescriptions,
    invalidSitelinks,
  };
}
