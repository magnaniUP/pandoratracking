import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { createCampaign, getCampaigns } from "@/lib/db/campaigns";
import {
  DEFAULT_AFFILIATE_PLATFORMS,
  getAffiliatePlatforms,
  seedDefaultAffiliatePlatforms,
} from "@/lib/db/affiliatePlatforms";
import { recordAuditLog } from "@/lib/db/audit";
import { extractClientIp } from "@/lib/security/csrf";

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
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "TODAS";
    const traffic_source = searchParams.get("traffic_source") || "TODAS";
    const sortBy = searchParams.get("sortBy") || "created_at";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const [{ campaigns, total }, initialPlatforms] = await Promise.all([
      getCampaigns({
        userId: user.id,
        search,
        status,
        traffic_source,
        sortBy,
        sortOrder,
        limit: 100,
      }),
      getAffiliatePlatforms(),
    ]);

    let affiliatePlatforms = initialPlatforms;
    if (
      !affiliatePlatforms ||
      affiliatePlatforms.length < DEFAULT_AFFILIATE_PLATFORMS.length
    ) {
      affiliatePlatforms = await seedDefaultAffiliatePlatforms();
    }

    return NextResponse.json({
      ok: true,
      campaigns,
      total,
      affiliatePlatforms,
    });
  } catch (error) {
    console.error("[API GET /api/campaigns]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao listar campanhas." },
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
    const campaign = await createCampaign(
      {
        name: body?.name,
        product_name: body?.product_name,
        affiliate_platform_id: body?.affiliate_platform_id || null,
        traffic_source: body?.traffic_source,
        destination_url: body?.destination_url,
        status: body?.status || "ACTIVE",
      },
      user.id
    );

    await recordAuditLog({
      userId: user.id,
      eventType: "CAMPAIGN_CREATED",
      description: `Campanha "${campaign.name}" criada.`,
      entityType: "Campaign",
      entityId: campaign.id,
      result: "SUCCESS",
      ipAddress: extractClientIp(request),
    });

    return NextResponse.json({ ok: true, campaign }, { status: 201 });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro interno ao criar campanha.",
      },
      { status }
    );
  }
}
