import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  createTrackingLink,
  getTrackingLinks,
} from "@/lib/db/trackingLinks";
import { getCampaigns } from "@/lib/db/campaigns";
import { getDomains } from "@/lib/db/domains";
import { resolveRequestOrigin } from "@/lib/url";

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
    const campaignId = searchParams.get("campaign_id") || "TODAS";
    const status = searchParams.get("status") || "TODAS";

    const [links, campaignsResult, domains] = await Promise.all([
      getTrackingLinks({ userId: user.id, search, campaignId, status }),
      getCampaigns({ userId: user.id, limit: 100 }),
      getDomains({ userId: user.id }),
    ]);

    return NextResponse.json({
      ok: true,
      links,
      campaigns: campaignsResult.campaigns,
      domains,
    });
  } catch (error) {
    console.error("[API GET /api/tracking-links]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar links de rastreamento." },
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
    const requestOrigin = resolveRequestOrigin(request);

    const link = await createTrackingLink({
      userId: user.id,
      name: body?.name,
      campaignId: body?.campaign_id,
      domainId: body?.domain_id || null,
      originalUrl: body?.original_url,
      trafficSource: body?.traffic_source,
      generationMode: body?.generation_mode || "TRACKABLE",
      subidParam: body?.subid_param || "subid",
      utmSource: body?.utm_source,
      utmMedium: body?.utm_medium,
      utmCampaign: body?.utm_campaign,
      utmContent: body?.utm_content,
      utmTerm: body?.utm_term,
      captureGclid: body?.capture_gclid ?? true,
      captureFbclid: body?.capture_fbclid ?? true,
      appOrigin: requestOrigin,
    });

    return NextResponse.json({ ok: true, link }, { status: 201 });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500
            ? error.message
            : "Erro interno ao criar link de rastreamento.",
      },
      { status }
    );
  }
}
