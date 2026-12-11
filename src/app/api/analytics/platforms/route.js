import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPlatformsAnalytics } from "@/lib/db/analytics";
import { DASHBOARD_PERIODS, resolvePeriodRange } from "@/lib/dashboard/dateRange";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_30_DAYS;
    const { startDate, endDate } = resolvePeriodRange(
      period,
      searchParams.get("startDate") || undefined,
      searchParams.get("endDate") || undefined
    );

    const data = await getPlatformsAnalytics({
      userId: user.id,
      startDate,
      endDate,
      currency: searchParams.get("currency") || "",
    });

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("[API /api/analytics/platforms GET]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao carregar análise de plataformas." },
      { status: 500 }
    );
  }
}
