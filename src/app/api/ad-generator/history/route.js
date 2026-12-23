import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  createAdGeneration,
  listAdGenerations,
} from "@/lib/db/adGenerations";
import { validateAdBundle } from "@/lib/adGenerator/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const items = await listAdGenerations(user.id);
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    console.error("[API GET /api/ad-generator/history]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar histórico de gerações." },
      { status: 500 }
    );
  }
}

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

    const body = await request.json().catch(() => null);
    if (!body?.source_url || !body?.headlines_json) {
      return NextResponse.json(
        { ok: false, error: "Dados incompletos para salvar a geração." },
        { status: 400 }
      );
    }

    const validation = validateAdBundle({
      headlines: body.headlines_json,
      descriptions: body.descriptions_json,
      sitelinks: body.sitelinks_json,
    });

    const saved = await createAdGeneration(body, user.id);

    return NextResponse.json(
      { ok: true, item: saved, validation },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API POST /api/ad-generator/history]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao salvar geração no histórico." },
      { status: 500 }
    );
  }
}
