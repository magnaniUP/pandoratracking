import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import { checkRateLimit, recordFailedAttempt } from "@/lib/security/rateLimit";
import { generateAdsFromAnalysis } from "@/lib/adGenerator/service";
import { getAiConfigurationStatus } from "@/lib/adGenerator/aiProvider";
import { normalizeLanguageCode } from "@/lib/adGenerator/languages";
import { validateAdBundle } from "@/lib/adGenerator/validators";

export const dynamic = "force-dynamic";

const ALLOWED_TARGETS = new Set([
  "all",
  "group1",
  "group2",
  "group3",
  "descriptions",
  "sitelinks",
]);

export async function POST(request) {
  try {
    const csrf = assertSameOrigin(request);
    if (!csrf.ok) {
      return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
    }

    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const rateKey = `ad-generate:${user.id}:${extractClientIp(request)}`;
    const rate = checkRateLimit(rateKey, {
      maxAttempts: 25,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Limite temporário de gerações atingido. Aguarde ${rate.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }
    recordFailedAttempt(rateKey, { windowMs: 10 * 60 * 1000 });

    const aiStatus = getAiConfigurationStatus();
    if (!aiStatus.configured) {
      return NextResponse.json(
        {
          ok: false,
          code: "AI_NOT_CONFIGURED",
          error:
            "Integração de IA não configurada. Defina GEMINI_API_KEY (ou OPENAI_API_KEY) nas variáveis de ambiente do servidor.",
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    const analysis = body?.analysis;
    if (!analysis || !analysis.sourceUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: "Analise a página do produto antes de gerar os anúncios.",
        },
        { status: 400 }
      );
    }

    const target = ALLOWED_TARGETS.has(body?.target) ? body.target : "all";
    const language =
      normalizeLanguageCode(body?.language) ||
      normalizeLanguageCode(analysis.language) ||
      "pt-BR";
    const country =
      typeof body?.country === "string" && body.country.trim()
        ? body.country.trim()
        : analysis.country || null;

    const result = await generateAdsFromAnalysis({
      analysis,
      language,
      country,
      target,
    });

    if (target === "all") {
      const allowedUrls = [
        analysis.sourceUrl,
        ...(Array.isArray(analysis.internalLinks)
          ? analysis.internalLinks.map((l) => l.url)
          : []),
      ];
      const validation = validateAdBundle(result, allowedUrls);
      return NextResponse.json({
        ok: true,
        target,
        language,
        result,
        validation,
      });
    }

    return NextResponse.json({
      ok: true,
      target,
      language,
      result,
    });
  } catch (error) {
    const code = error?.code || "GENERATE_ERROR";
    const status =
      code === "AI_NOT_CONFIGURED"
        ? 503
        : code === "AI_TIMEOUT"
        ? 504
        : 500;

    return NextResponse.json(
      {
        ok: false,
        code,
        error: error?.message || "Erro ao gerar textos com IA.",
      },
      { status }
    );
  }
}
