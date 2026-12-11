import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  deletePostbackConfig,
  updatePostbackConfig,
} from "@/lib/db/postbacks";

export const dynamic = "force-dynamic";

async function handleUpdate(request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const postback = await updatePostbackConfig({
      id: params?.id,
      userId: user.id,
      name: body?.name,
      campaignId: body?.campaign_id,
      clickIdParam: body?.click_id_param,
      parameterMapping: body?.parameter_mapping,
      platformSecret: body?.platform_secret,
      status: body?.status,
    });

    return NextResponse.json({ ok: true, postback });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro ao atualizar postback.",
      },
      { status }
    );
  }
}

export async function PATCH(request, context) {
  return handleUpdate(request, context);
}

export async function PUT(request, context) {
  return handleUpdate(request, context);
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

    await deletePostbackConfig({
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
          status < 500 ? error.message : "Erro ao excluir postback.",
      },
      { status }
    );
  }
}
