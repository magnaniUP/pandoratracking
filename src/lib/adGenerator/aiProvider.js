/**
 * Camada de abstração de provedores de Inteligência Artificial (server-side only).
 * Suporta troca de provedor via variável de ambiente AI_PROVIDER (gemini | openai),
 * sem expor credenciais no frontend.
 */

function resolveGeminiModel() {
  const raw = (process.env.GEMINI_MODEL || "").trim().replace(/^models\//i, "");
  if (!raw || /^gemini-(1\.5|2\.0|2\.5)-/i.test(raw)) {
    return "gemini-3.5-flash-lite";
  }
  return raw;
}

export function getAiConfigurationStatus() {
  const configuredProvider = (process.env.AI_PROVIDER || "").trim().toLowerCase();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());

  let activeProvider = null;
  if (configuredProvider === "openai" && hasOpenAi) {
    activeProvider = "openai";
  } else if (configuredProvider === "gemini" && hasGemini) {
    activeProvider = "gemini";
  } else if (!configuredProvider) {
    if (hasGemini) activeProvider = "gemini";
    else if (hasOpenAi) activeProvider = "openai";
  }

  return {
    configured: Boolean(activeProvider),
    provider: activeProvider,
    model:
      activeProvider === "gemini"
        ? resolveGeminiModel()
        : activeProvider === "openai"
        ? process.env.OPENAI_MODEL || "gpt-4o-mini"
        : null,
  };
}

function parseJsonResponse(rawText) {
  if (!rawText || typeof rawText !== "string") {
    throw new Error("A IA retornou uma resposta vazia.");
  }

  let cleaned = rawText.trim();
  // Remove blocos de código markdown caso o modelo inclua ```json ... ```
  if (cleaned.startsWith("```")) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Tenta localizar o primeiro objeto JSON válido na resposta
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // segue para erro
      }
    }
    const err = new Error("A resposta da IA não está em formato JSON válido.");
    err.code = "AI_INVALID_JSON";
    throw err;
  }
}

const TRANSIENT_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiJson({
  systemPrompt,
  userPrompt,
  temperature = 0.4,
  timeoutMs = 45000,
  maxRetries = 2,
}) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = resolveGeminiModel();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "");
        let apiMessage = "";
        try {
          const parsedErr = JSON.parse(errorBody);
          apiMessage = parsedErr?.error?.message || "";
        } catch {
          apiMessage = "";
        }

        if (TRANSIENT_STATUS_CODES.has(response.status) && attempt < maxRetries) {
          clearTimeout(timer);
          await sleep(1000 * (attempt + 1) + Math.floor(Math.random() * 500));
          continue;
        }

        const friendlyHint =
          response.status === 503
            ? "O serviço da API Gemini está temporariamente indisponível ou sobrecarregado. Tente novamente em alguns segundos."
            : response.status === 429
            ? "Limite de requisições da API Gemini atingido no momento. Aguarde alguns segundos e tente novamente."
            : "";

        const err = new Error(
          `Falha na comunicação com o provedor Gemini (HTTP ${response.status}${
            apiMessage ? `: ${apiMessage}` : ""
          }).${friendlyHint ? ` ${friendlyHint}` : ""}`
        );
        err.code = "AI_PROVIDER_ERROR";
        err.details = errorBody.slice(0, 300);
        throw err;
      }

      const data = await response.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p?.text || "")
          .join("") || "";

      return parseJsonResponse(text);
    } catch (err) {
      clearTimeout(timer);
      if (err?.name === "AbortError") {
        if (attempt < maxRetries) {
          await sleep(800 * (attempt + 1));
          continue;
        }
        const timeoutErr = new Error(
          "Tempo limite excedido ao aguardar resposta da IA."
        );
        timeoutErr.code = "AI_TIMEOUT";
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

async function callOpenAiJson({
  systemPrompt,
  userPrompt,
  temperature = 0.4,
  timeoutMs = 45000,
}) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      const err = new Error(
        `Falha na comunicação com o provedor OpenAI (HTTP ${response.status}).`
      );
      err.code = "AI_PROVIDER_ERROR";
      err.details = errorBody.slice(0, 300);
      throw err;
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content || "";
    return parseJsonResponse(text);
  } catch (err) {
    if (err?.name === "AbortError") {
      const timeoutErr = new Error(
        "Tempo limite excedido ao aguardar resposta da IA."
      );
      timeoutErr.code = "AI_TIMEOUT";
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Executa uma chamada estruturada (JSON) ao provedor de IA configurado.
 */
export async function generateStructuredJson({
  systemPrompt,
  userPrompt,
  temperature = 0.4,
  timeoutMs = 45000,
}) {
  const status = getAiConfigurationStatus();

  if (!status.configured) {
    const err = new Error(
      "Nenhum provedor de IA configurado no servidor. Configure GEMINI_API_KEY ou OPENAI_API_KEY nas variáveis de ambiente."
    );
    err.code = "AI_NOT_CONFIGURED";
    throw err;
  }

  if (status.provider === "gemini") {
    return callGeminiJson({ systemPrompt, userPrompt, temperature, timeoutMs });
  }

  if (status.provider === "openai") {
    return callOpenAiJson({ systemPrompt, userPrompt, temperature, timeoutMs });
  }

  const err = new Error("Provedor de IA não suportado.");
  err.code = "AI_NOT_CONFIGURED";
  throw err;
}
