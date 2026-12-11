import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { extractClientIp } from "@/lib/security/csrf";
import { buildSafeBackupJson } from "@/lib/db/settings";
import { recordAuditLog } from "@/lib/db/audit";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const backup = await buildSafeBackupJson(user.id);

    await recordAuditLog({
      userId: user.id,
      eventType: "BACKUP_EXPORTED",
      description: "Backup JSON seguro de configurações, campanhas, links e investimentos exportado.",
      entityType: "Backup",
      result: "SUCCESS",
      ipAddress: extractClientIp(request),
    });

    const filename = `pandoratracking-backup-${new Date().toISOString().slice(0, 10)}.json`;
    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[API /api/backup GET]", err?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao gerar backup dos dados." },
      { status: 500 }
    );
  }
}
