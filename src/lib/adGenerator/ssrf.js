import dns from "dns/promises";
import net from "net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "169.254.169.254",
  "100.100.100.200",
]);

function ipv4ToInt(ip) {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function isBlockedIpv4(ip) {
  const intVal = ipv4ToInt(ip);
  if (intVal === null) return true;

  const ranges = [
    [0x00000000, 0x00ffffff], // 0.0.0.0/8
    [0x0a000000, 0x0affffff], // 10.0.0.0/8
    [0x64400000, 0x647fffff], // 100.64.0.0/10 (CGNAT)
    [0x7f000000, 0x7fffffff], // 127.0.0.0/8 (Loopback)
    [0xa9fe0000, 0xa9feffff], // 169.254.0.0/16 (Link-local & Cloud Metadata)
    [0xac100000, 0xac1fffff], // 172.16.0.0/12
    [0xc0000000, 0xc00000ff], // 192.0.0.0/24
    [0xc0000200, 0xc00002ff], // 192.0.2.0/24 (TEST-NET-1)
    [0xc0a80000, 0xc0a8ffff], // 192.168.0.0/16
    [0xc6120000, 0xc613ffff], // 198.18.0.0/15
    [0xc6336400, 0xc63364ff], // 198.51.100.0/24 (TEST-NET-2)
    [0xcb007100, 0xcb0071ff], // 203.0.113.0/24 (TEST-NET-3)
    [0xe0000000, 0xffffffff], // 224.0.0.0/4 Multicast & Reserved
  ];

  return ranges.some(([start, end]) => intVal >= start && intVal <= end);
}

/**
 * Verifica se um endereço IP (IPv4 ou IPv6) pertence a faixas privadas, locais,
 * loopback, CGNAT, multicast ou metadados de cloud.
 */
export function isBlockedIpAddress(rawIp) {
  if (!rawIp || typeof rawIp !== "string") return true;
  const ip = rawIp.trim().replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();

  const ipType = net.isIP(ip);
  if (ipType === 4) {
    return isBlockedIpv4(ip);
  }

  if (ipType === 6) {
    if (ip === "::" || ip === "::1") return true;

    // IPv4-mapped IPv6 (ex: ::ffff:127.0.0.1 ou ::ffff:7f00:1)
    if (ip.startsWith("::ffff:")) {
      const tail = ip.slice(7);
      if (net.isIP(tail) === 4) {
        return isBlockedIpv4(tail);
      }
      const hexParts = tail.split(":");
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
          return isBlockedIpv4(v4);
        }
      }
      return true;
    }

    // ULA fc00::/7, Link-local fe80::/10, Site-local fec0::/10, Multicast ff00::/8
    if (
      ip.startsWith("fc") ||
      ip.startsWith("fd") ||
      ip.startsWith("fe8") ||
      ip.startsWith("fe9") ||
      ip.startsWith("fea") ||
      ip.startsWith("feb") ||
      ip.startsWith("fec") ||
      ip.startsWith("fed") ||
      ip.startsWith("fee") ||
      ip.startsWith("fef") ||
      ip.startsWith("ff")
    ) {
      return true;
    }

    return false;
  }

  return true;
}

/**
 * Valida sintaxe, protocolo, credenciais e hostname de uma URL antes da conexão.
 */
export function validatePublicUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "Informe uma URL válida." };
  }

  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) {
    return { valid: false, error: "A URL informada excede o limite de caracteres." };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Formato de URL inválido. Inclua http:// ou https://." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      valid: false,
      error: "Apenas URLs com protocolo HTTP ou HTTPS são permitidas.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: "URLs com usuário ou senha embutidos não são permitidas.",
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname) {
    return { valid: false, error: "Hostname ausente na URL." };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localdomain")
  ) {
    return {
      valid: false,
      error: "Acesso bloqueado: endereços locais ou internos não são permitidos.",
    };
  }

  const cleanHost = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(cleanHost) !== 0 && isBlockedIpAddress(cleanHost)) {
    return {
      valid: false,
      error: "Acesso bloqueado: endereços IP privados ou reservados não são permitidos.",
    };
  }

  return { valid: true, url: parsed.toString(), parsed };
}

/**
 * Resolve DNS do hostname e garante que todos os IPs retornados são públicos.
 */
export async function resolveAndValidateHostname(hostname) {
  const cleanHost = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (net.isIP(cleanHost) !== 0) {
    if (isBlockedIpAddress(cleanHost)) {
      throw new Error("Endereço IP privado ou de rede interna bloqueado.");
    }
    return [cleanHost];
  }

  let records;
  try {
    records = await dns.lookup(cleanHost, { all: true, verbatim: true });
  } catch {
    throw new Error("Não foi possível resolver o domínio da URL informada.");
  }

  if (!records || records.length === 0) {
    throw new Error("Nenhum endereço IP válido encontrado para o domínio.");
  }

  for (const record of records) {
    if (isBlockedIpAddress(record.address)) {
      throw new Error(
        "Acesso bloqueado: o domínio aponta para um endereço IP privado ou interno."
      );
    }
  }

  return records.map((r) => r.address);
}

/**
 * Faz o download seguro de uma página pública HTML/texto com proteção contra SSRF,
 * validação de redirecionamentos, timeout e limite de tamanho.
 */
export async function safeFetchPublicPage(
  initialUrl,
  { timeoutMs = 12000, maxBytes = 2 * 1024 * 1024, maxRedirects = 5 } = {}
) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = validatePublicUrl(currentUrl);
    if (!check.valid) {
      const err = new Error(check.error);
      err.code = "SSRF_BLOCKED";
      throw err;
    }

    try {
      await resolveAndValidateHostname(check.parsed.hostname);
    } catch (dnsErr) {
      const err = new Error(dnsErr.message);
      err.code = "SSRF_BLOCKED";
      throw err;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response;
    try {
      response = await fetch(check.url, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; PandoraTrackingBot/1.0; +https://pandoratracking.vercel.app)",
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
          "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8,*;q=0.5",
        },
      });
    } catch (fetchErr) {
      clearTimeout(timer);
      if (fetchErr?.name === "AbortError") {
        const err = new Error(
          "Tempo limite excedido ao tentar acessar a página de vendas."
        );
        err.code = "FETCH_TIMEOUT";
        throw err;
      }
      const err = new Error(
        "Não foi possível conectar ao site informado. Verifique se a URL está acessível."
      );
      err.code = "FETCH_FAILED";
      throw err;
    }

    // Trata redirecionamentos manualmente para validar cada destino contra SSRF
    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const location = response.headers.get("location");
      if (!location) {
        const err = new Error("Redirecionamento inválido sem URL de destino.");
        err.code = "FETCH_FAILED";
        throw err;
      }
      if (hop === maxRedirects) {
        const err = new Error("Muitos redirecionamentos ao acessar a página.");
        err.code = "TOO_MANY_REDIRECTS";
        throw err;
      }
      try {
        currentUrl = new URL(location, check.url).toString();
      } catch {
        const err = new Error("URL de redirecionamento inválida.");
        err.code = "SSRF_BLOCKED";
        throw err;
      }
      continue;
    }

    if (!response.ok) {
      clearTimeout(timer);
      const err = new Error(
        `A página retornou status HTTP ${response.status} e não pôde ser analisada.`
      );
      err.code = "HTTP_ERROR";
      err.statusCode = response.status;
      throw err;
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (
      contentType &&
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("text/plain")
    ) {
      clearTimeout(timer);
      const err = new Error(
        "O endereço informado não retornou uma página HTML legível."
      );
      err.code = "UNSUPPORTED_CONTENT_TYPE";
      throw err;
    }

    const contentLengthHeader = Number(response.headers.get("content-length") || 0);
    if (contentLengthHeader > maxBytes) {
      clearTimeout(timer);
      const err = new Error(
        "A página excede o tamanho máximo permitido para análise."
      );
      err.code = "PAYLOAD_TOO_LARGE";
      throw err;
    }

    try {
      const reader = response.body?.getReader();
      if (!reader) {
        const text = await response.text();
        clearTimeout(timer);
        if (Buffer.byteLength(text, "utf8") > maxBytes) {
          const err = new Error("A página excede o tamanho máximo permitido.");
          err.code = "PAYLOAD_TOO_LARGE";
          throw err;
        }
        return {
          finalUrl: check.url,
          status: response.status,
          contentType,
          html: text,
        };
      }

      const chunks = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          const err = new Error(
            "A página excede o tamanho máximo permitido (2 MB) para análise."
          );
          err.code = "PAYLOAD_TOO_LARGE";
          throw err;
        }
        chunks.push(value);
      }

      clearTimeout(timer);
      const buffer = Buffer.concat(chunks);
      const html = buffer.toString("utf8");

      return {
        finalUrl: check.url,
        status: response.status,
        contentType,
        html,
      };
    } catch (readErr) {
      clearTimeout(timer);
      if (readErr?.code) throw readErr;
      if (readErr?.name === "AbortError") {
        const err = new Error("Tempo limite excedido durante a leitura da página.");
        err.code = "FETCH_TIMEOUT";
        throw err;
      }
      const err = new Error("Falha ao ler o conteúdo da página.");
      err.code = "FETCH_FAILED";
      throw err;
    }
  }

  const err = new Error("Não foi possível acessar a página informada.");
  err.code = "FETCH_FAILED";
  throw err;
}
