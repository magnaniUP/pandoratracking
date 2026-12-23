import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import { checkRateLimit, recordFailedAttempt } from "@/lib/security/rateLimit";
import { safeFetchPublicPage } from "@/lib/adGenerator/ssrf";
import { extractPageContent } from "@/lib/adGenerator/pageAnalyzer";
import { analyzeSalesPageWithAi } from "@/lib/adGenerator/service";
import { getAiConfigurationStatus } from "@/lib/adGenerator/aiProvider";

export const dynamic = "force-dynamic";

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

    const rateKey = `ad-analyze:${user.id}:${extractClientIp(request)}`;
    const rate = checkRateLimit(rateKey, {
      maxAttempts: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Muitas análises em sequência. Aguarde ${rate.retryAfterSeconds}s antes de tentar novamente.`,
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
    const url = typeof body?.url === "string" ? body.url.trim() : "";
    if (!url) {
      return NextResponse.json(
        { ok: false, error: "Informe a URL da página de vendas." },
        { status: 400 }
      );
    }

    const fetched = await safeFetchPublicPage(url);
    const extracted = extractPageContent(fetched.html, fetched.finalUrl);

    if (!extracted.bodyText || extracted.bodyText.length < 40) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "A página foi acessada, mas não contém texto legível suficiente para análise (pode depender exclusivamente de renderização via JavaScript).",
        },
        { status: 422 }
      );
    }

    const analysis = await analyzeSalesPageWithAi(extracted, {
      productName: body?.productName,
      targetCountry: body?.targetCountry,
      language: body?.language,
    });

    return NextResponse.json({
      ok: true,
      analysis,
      aiProvider: aiStatus.provider,
    });
  } catch (error) {
    const code = error?.code || "ANALYZE_ERROR";
    const status =
      code === "SSRF_BLOCKED"
        ? 400
        : code === "AI_NOT_CONFIGURED"
        ? 503
        : code === "FETCH_TIMEOUT" || code === "AI_TIMEOUT"
        ? 504
        : code === "HTTP_ERROR" || code === "FETCH_FAILED"
        ? 422
        : 500;

    return NextResponse.json(
      {
        ok: false,
        code,
        error: error?.message || "Erro ao analisar a página do produto.",
      },
      { status }
    );
  }
}
