import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  getTelegramOverview,
  saveTelegramConfig,
} from "@/lib/db/telegram";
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
    const statusFilter = searchParams.get("status") || "TODOS";
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_30_DAYS;
    const { startDate, endDate } = resolvePeriodRange(period);

    const overview = await getTelegramOverview({
      userId: user.id,
      statusFilter,
      startDate,
      endDate,
    });

    return NextResponse.json({
      ok: true,
      connection: overview.connection,
      logs: overview.logs,
    });
  } catch (error) {
    console.error("[API GET /api/telegram]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar integração do Telegram." },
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
    const saved = await saveTelegramConfig({
      userId: user.id,
      botToken: body?.bot_token,
      chatId: body?.chat_id,
      preferences: body?.preferences || {},
    });

    return NextResponse.json({ ok: true, connection: saved });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro ao salvar configuração do Telegram.",
      },
      { status }
    );
  }
}
