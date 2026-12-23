import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  deleteAdGeneration,
  updateAdGeneration,
} from "@/lib/db/adGenerations";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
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

    const id = params?.id;
    const body = await request.json().catch(() => null);
    if (!id || !body) {
      return NextResponse.json(
        { ok: false, error: "Requisição inválida." },
        { status: 400 }
      );
    }

    const updated = await updateAdGeneration(id, body, user.id);
    return NextResponse.json({ ok: true, item: updated });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error: error?.message || "Erro ao atualizar geração salva.",
      },
      { status }
    );
  }
}

export async function DELETE(request, { params }) {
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

    const id = params?.id;
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "ID não informado." },
        { status: 400 }
      );
    }

    await deleteAdGeneration(id, user.id);
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error: error?.message || "Erro ao excluir geração.",
      },
      { status }
    );
  }
}
