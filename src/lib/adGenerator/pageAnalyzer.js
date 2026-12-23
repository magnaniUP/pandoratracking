import { normalizeLanguageCode } from "./languages.js";

const HTML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "–",
  "&mdash;": "—",
  "&reg;": "®",
  "&trade;": "™",
  "&copy;": "©",
  "&euro;": "€",
};

function decodeHtmlEntities(str) {
  if (!str) return "";
  return str
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCharCode(n) : _;
    })
    .replace(
      /&(amp|lt|gt|quot|#39|apos|nbsp|ndash|mdash|reg|trade|copy|euro);/g,
      (match) => HTML_ENTITIES[match] || match
    );
}

function stripTags(html) {
  return decodeHtmlEntities(
    String(html || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function getAttr(tag, attrName) {
  const regex = new RegExp(
    `${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i"
  );
  const match = tag.match(regex);
  return decodeHtmlEntities((match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim());
}

/**
 * Extrai metadados, links internos e texto limpo de uma página HTML sem executar JavaScript.
 */
export function extractPageContent(html, pageUrl) {
  const rawHtml = String(html || "");
  const parsedPageUrl = new URL(pageUrl);
  const baseDomain = parsedPageUrl.hostname.replace(/^www\./, "").toLowerCase();

  // Idioma declarado na tag <html lang="...">
  const htmlTagMatch = rawHtml.match(/<html\b[^>]*>/i);
  const htmlLang = htmlTagMatch ? getAttr(htmlTagMatch[0], "lang") : "";

  // Título da página
  const titleMatch = rawHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? stripTags(titleMatch[1]) : "";

  // Meta tags relevantes
  let metaDescription = "";
  let ogTitle = "";
  let ogDescription = "";
  let ogLocale = "";
  let ogSiteName = "";

  const metaTags = rawHtml.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const name = getAttr(tag, "name").toLowerCase();
    const prop = getAttr(tag, "property").toLowerCase();
    const content = getAttr(tag, "content");
    if (!content) continue;

    if (name === "description" && !metaDescription) metaDescription = content;
    if (prop === "og:title" && !ogTitle) ogTitle = content;
    if (prop === "og:description" && !ogDescription) ogDescription = content;
    if (prop === "og:locale" && !ogLocale) ogLocale = content;
    if (prop === "og:site_name" && !ogSiteName) ogSiteName = content;
  }

  // Extrai links internos reais da página antes de remover tags
  const internalLinksMap = new Map();
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let anchorMatch;
  while ((anchorMatch = anchorRegex.exec(rawHtml)) !== null) {
    const attrs = anchorMatch[1] || "";
    const href = getAttr(`<a ${attrs}>`, "href");
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("javascript:") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    ) {
      continue;
    }

    try {
      const resolved = new URL(href, parsedPageUrl.toString());
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
        continue;
      }
      const linkHost = resolved.hostname.replace(/^www\./, "").toLowerCase();
      // Considera apenas links do mesmo domínio ou subdomínio
      if (
        linkHost === baseDomain ||
        linkHost.endsWith(`.${baseDomain}`) ||
        baseDomain.endsWith(`.${linkHost}`)
      ) {
        resolved.hash = "";
        const normalizedUrl = resolved.toString();
        const anchorText = stripTags(anchorMatch[2]).slice(0, 80);
        if (!internalLinksMap.has(normalizedUrl)) {
          internalLinksMap.set(normalizedUrl, {
            url: normalizedUrl,
            label: anchorText || resolved.pathname || "/",
          });
        }
      }
    } catch {
      // Ignora links malformados
    }

    if (internalLinksMap.size >= 30) break;
  }

  // Remove scripts, estilos, SVGs, iframes e comentários HTML
  const cleanedHtml = rawHtml
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, " ");

  // Extrai cabeçalhos (h1, h2, h3)
  const headings = [];
  const headingRegex = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hMatch;
  while ((hMatch = headingRegex.exec(cleanedHtml)) !== null) {
    const text = stripTags(hMatch[1]);
    if (text && text.length >= 2 && headings.length < 30) {
      headings.push(text.slice(0, 160));
    }
  }

  // Texto principal limpo
  const bodyMatch = cleanedHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const bodySource = bodyMatch ? bodyMatch[1] : cleanedHtml;
  const bodyText = stripTags(
    bodySource.replace(
      /<\/(p|div|li|tr|h1|h2|h3|h4|h5|h6|section|article|br)>/gi,
      "\n"
    )
  )
    .replace(/\n{2,}/g, "\n")
    .slice(0, 14000);

  const detectedLanguageHint =
    normalizeLanguageCode(htmlLang) || normalizeLanguageCode(ogLocale) || null;

  return {
    url: parsedPageUrl.toString(),
    domain: parsedPageUrl.hostname,
    htmlLang: htmlLang || null,
    ogLocale: ogLocale || null,
    detectedLanguageHint,
    pageTitle,
    ogTitle,
    ogSiteName,
    metaDescription,
    ogDescription,
    headings,
    internalLinks: Array.from(internalLinksMap.values()),
    bodyText,
  };
}
