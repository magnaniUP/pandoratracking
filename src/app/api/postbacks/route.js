import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  getAffiliatePlatforms,
  seedDefaultAffiliatePlatforms,
} from "@/lib/db/affiliatePlatforms";
import { getCampaigns } from "@/lib/db/campaigns";
import {
  createPostbackConfig,
  getPostbacksOverview,
} from "@/lib/db/postbacks";
import {
  DASHBOARD_PERIODS,
  resolvePeriodRange,
} from "@/lib/dashboard/dateRange";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const platformId = searchParams.get("platform_id") || "TODAS";
    const campaignId = searchParams.get("campaign_id") || "TODAS";
    const processingStatus = searchParams.get("status") || "TODOS";
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_30_DAYS;

    const { startDate, endDate } = resolvePeriodRange(period);

    // Garante idempotentemente que todas as plataformas padrão estejam cadastradas
    const platforms = await seedDefaultAffiliatePlatforms();

    const [overview, campaignsResult] = await Promise.all([
      getPostbacksOverview({
        userId: user.id,
        platformId,
        campaignId,
        processingStatus,
        startDate,
        endDate,
      }),
      getCampaigns({ userId: user.id, limit: 100 }),
    ]);

    const enrichedPlatforms = platforms.map((p) => {
      const configuredCount = overview.postbacks.filter(
        (pb) => pb.affiliate_platform_id === p.id && pb.status === "ACTIVE"
      ).length;
      const postbacksReceived = overview.platformStats.logsMap.get(p.id) || 0;
      const salesCount = overview.platformStats.salesMap.get(p.id) || 0;
      const lastActivity = overview.platformStats.lastMap.get(p.id) || null;

      return {
        ...p,
        configuredCount,
        integrationStatus:
          configuredCount > 0 ? "CONFIGURED" : "NOT_CONFIGURED",
        postbacksReceived,
        salesCount,
        lastActivity: lastActivity ? lastActivity.toISOString() : null,
      };
    });

    return NextResponse.json({
      ok: true,
      platforms: enrichedPlatforms,
      postbacks: overview.postbacks,
      logs: overview.logs,
      campaigns: campaignsResult.campaigns,
    });
  } catch (error) {
    console.error("[API GET /api/postbacks]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar plataformas e postbacks." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const requestOrigin = new URL(request.url).origin;

    const result = await createPostbackConfig({
      userId: user.id,
      name: body?.name,
      campaignId: body?.campaign_id || null,
      affiliatePlatformId: body?.affiliate_platform_id,
      clickIdParam: body?.click_id_param || "click_id",
      parameterMapping: body?.parameter_mapping || null,
      platformSecret: body?.platform_secret || null,
      appOrigin: requestOrigin,
    });

    return NextResponse.json(
      {
        ok: true,
        postback: result.postback,
        oneTimeFullUrl: result.oneTimeFullUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500
            ? error.message
            : "Erro interno ao criar configuração de postback.",
      },
      { status }
    );
  }
}
