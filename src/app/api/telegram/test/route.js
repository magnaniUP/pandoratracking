import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  disconnectTelegram,
  verifyAndTestTelegram,
} from "@/lib/db/telegram";

export const dynamic = "force-dynamic";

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
    const action = body?.action;

    if (action === "disconnect") {
      await disconnectTelegram({ userId: user.id });
      return NextResponse.json({
        ok: true,
        message: "Telegram desconectado com segurança.",
      });
    }

    if (action === "verify" || action === "send_test") {
      const result = await verifyAndTestTelegram({
        userId: user.id,
        action,
        overrideToken: body?.bot_token || "",
        overrideChatId: body?.chat_id || "",
      });

      return NextResponse.json(result, {
        status: result.ok ? 200 : 400,
      });
    }

    return NextResponse.json(
      { ok: false, error: "Ação inválida." },
      { status: 400 }
    );
  } catch (error) {
    console.error("[API POST /api/telegram/test]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao executar ação no Telegram." },
      { status: 500 }
    );
  }
}
