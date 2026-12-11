import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { deleteDomain, updateDomain } from "@/lib/db/domains";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const domain = await updateDomain({
      id: params?.id,
      userId: user.id,
      domainName: body?.domain_name,
      status: body?.status,
    });

    return NextResponse.json({ ok: true, domain });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro interno ao atualizar domínio.",
      },
      { status }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    await deleteDomain({
      id: params?.id,
      userId: user.id,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro interno ao excluir domínio.",
      },
      { status }
    );
  }
}
