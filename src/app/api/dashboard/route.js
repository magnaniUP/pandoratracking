import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/db/dashboard";
import {
  DASHBOARD_PERIODS,
  resolvePeriodRange,
} from "@/lib/dashboard/dateRange";

export const dynamic = "force-dynamic";

const VALID_PERIODS = new Set(Object.values(DASHBOARD_PERIODS));

export async function GET(request) {
  try {
    // 1. Autenticação obrigatória no servidor (nunca confia em user_id do cliente)
    const { authenticated, user } = await getAuthenticatedUser();

    if (!authenticated || !user?.id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Não autorizado. Faça login para acessar o Dashboard.",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const rawPeriod = searchParams.get("period") || DASHBOARD_PERIODS.LAST_7_DAYS;
    const period = VALID_PERIODS.has(rawPeriod)
      ? rawPeriod
      : DASHBOARD_PERIODS.LAST_7_DAYS;

    const customStart = searchParams.get("startDate") || undefined;
    const customEnd = searchParams.get("endDate") || undefined;
    const page = Number(searchParams.get("page") || 1);
    const pageSize = Number(searchParams.get("pageSize") || 8);
    const sortBy = searchParams.get("sortBy") || "sale_date";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const filters = {
      campaignId: searchParams.get("campaignId") || "",
      productName: searchParams.get("productName") || "",
      platformId: searchParams.get("platformId") || "",
      trafficSource: searchParams.get("trafficSource") || "",
      saleStatus: searchParams.get("saleStatus") || "",
      currency: searchParams.get("currency") || "",
      granularity: searchParams.get("granularity") || "daily",
    };

    const { startDate, endDate, prevStartDate, prevEndDate } =
      resolvePeriodRange(period, customStart, customEnd);

    // 2. Isolamento garantido: usa exclusivamente user.id validado na sessão
    const data = await getDashboardData({
      userId: user.id,
      startDate,
      endDate,
      prevStartDate,
      prevEndDate,
      page,
      pageSize,
      sortBy,
      sortOrder,
      filters,
    });

    return NextResponse.json({
      ok: true,
      period,
      range: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      data,
    });
  } catch (error) {
    console.error("[API /api/dashboard] Erro ao consultar dados:", error?.message);
    return NextResponse.json(
      {
        ok: false,
        error:
          "Não foi possível carregar os dados do banco de dados no momento. Verifique a conexão com o Supabase/PostgreSQL e tente novamente.",
      },
      { status: 500 }
    );
  }
}
