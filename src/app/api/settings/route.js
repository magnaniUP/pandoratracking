import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import { getSettingsOverview, updateSystemSettings } from "@/lib/db/settings";
import { recordAuditLog } from "@/lib/db/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const overview = await getSettingsOverview(user.id);
    return NextResponse.json({ ok: true, data: overview });
  } catch (err) {
    console.error("[API /api/settings GET]", err?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar configurações do sistema." },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  const csrf = assertSameOrigin(request);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const updated = await updateSystemSettings(user.id, body);

    await recordAuditLog({
      userId: user.id,
      eventType: "SETTINGS_UPDATED",
      description: "Configurações gerais, rastreamento e privacidade atualizadas.",
      entityType: "SystemSetting",
      entityId: updated.id,
      result: "SUCCESS",
      ipAddress: extractClientIp(request),
    });

    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    console.error("[API /api/settings PUT]", err?.message);
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao salvar configurações." },
      { status: 400 }
    );
  }
}
