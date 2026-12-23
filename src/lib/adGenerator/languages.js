/**
 * Lista extensível de idiomas suportados para geração de anúncios no Google Ads.
 * Para adicionar novos idiomas no futuro, basta incluir um novo objeto em AD_LANGUAGES.
 */
export const AD_LANGUAGES = [
  {
    code: "pt-BR",
    label: "Português brasileiro",
    nativeName: "Português (Brasil)",
    defaultCountry: "Brasil",
    aliases: ["pt-br", "pt_br", "pt", "portuguese", "português"],
  },
  {
    code: "pt-PT",
    label: "Português europeu",
    nativeName: "Português (Portugal)",
    defaultCountry: "Portugal",
    aliases: ["pt-pt", "pt_pt"],
  },
  {
    code: "pl",
    label: "Polonês",
    nativeName: "Polski",
    defaultCountry: "Polônia",
    aliases: ["pl", "pl-pl", "polish", "polski"],
  },
  {
    code: "it",
    label: "Italiano",
    nativeName: "Italiano",
    defaultCountry: "Itália",
    aliases: ["it", "it-it", "italian"],
  },
  {
    code: "es",
    label: "Espanhol",
    nativeName: "Español",
    defaultCountry: "Espanha",
    aliases: ["es", "es-es", "es-mx", "es-ar", "spanish", "español"],
  },
  {
    code: "en",
    label: "Inglês",
    nativeName: "English",
    defaultCountry: "Estados Unidos",
    aliases: ["en", "en-us", "en-gb", "english"],
  },
  {
    code: "de",
    label: "Alemão",
    nativeName: "Deutsch",
    defaultCountry: "Alemanha",
    aliases: ["de", "de-de", "de-at", "german", "deutsch"],
  },
  {
    code: "fr",
    label: "Francês",
    nativeName: "Français",
    defaultCountry: "França",
    aliases: ["fr", "fr-fr", "french", "français"],
  },
  {
    code: "ro",
    label: "Romeno",
    nativeName: "Română",
    defaultCountry: "Romênia",
    aliases: ["ro", "ro-ro", "romanian", "română"],
  },
  {
    code: "hu",
    label: "Húngaro",
    nativeName: "Magyar",
    defaultCountry: "Hungria",
    aliases: ["hu", "hu-hu", "hungarian", "magyar"],
  },
  {
    code: "cs",
    label: "Tcheco",
    nativeName: "Čeština",
    defaultCountry: "República Tcheca",
    aliases: ["cs", "cs-cz", "cz", "czech", "čeština"],
  },
  {
    code: "sk",
    label: "Eslovaco",
    nativeName: "Slovenčina",
    defaultCountry: "Eslováquia",
    aliases: ["sk", "sk-sk", "slovak", "slovenčina"],
  },
  {
    code: "nl",
    label: "Holandês",
    nativeName: "Nederlands",
    defaultCountry: "Países Baixos",
    aliases: ["nl", "nl-nl", "nl-be", "dutch", "nederlands"],
  },
];

export const AD_LANGUAGE_MAP = Object.fromEntries(
  AD_LANGUAGES.map((lang) => [lang.code, lang])
);

/**
 * Normaliza códigos ou nomes de idioma para um dos códigos suportados.
 * Retorna null quando não reconhecido.
 */
export function normalizeLanguageCode(input) {
  if (!input || typeof input !== "string") return null;
  const cleaned = input.trim().toLowerCase();
  if (!cleaned || cleaned === "auto") return null;

  const exact = AD_LANGUAGES.find(
    (lang) =>
      lang.code.toLowerCase() === cleaned ||
      lang.label.toLowerCase() === cleaned ||
      lang.nativeName.toLowerCase() === cleaned ||
      lang.aliases.includes(cleaned)
  );
  if (exact) return exact.code;

  // Tenta prefixo (ex: "pl-PL" -> "pl", "pt-AO" -> "pt-PT")
  const prefix = cleaned.split(/[-_]/)[0];
  if (prefix === "pt") return "pt-BR";

  const byPrefix = AD_LANGUAGES.find((lang) =>
    lang.code.toLowerCase().startsWith(prefix)
  );
  return byPrefix ? byPrefix.code : null;
}

export function getLanguageInfo(code) {
  const normalized = normalizeLanguageCode(code);
  return normalized ? AD_LANGUAGE_MAP[normalized] : null;
}
