import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { createDomain, getDomains } from "@/lib/db/domains";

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

    const domains = await getDomains({ userId: user.id });
    return NextResponse.json({ ok: true, domains });
  } catch (error) {
    console.error("[API GET /api/domains]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao listar domínios." },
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
    const domain = await createDomain({
      userId: user.id,
      domainName: body?.domain_name,
    });

    return NextResponse.json({ ok: true, domain }, { status: 201 });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro interno ao cadastrar domínio.",
      },
      { status }
    );
  }
}
