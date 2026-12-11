import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import {
  assertResourceOwnership,
  getAuthenticatedUser,
} from "@/lib/auth/session";
import { buildGoogleOAuthUrl } from "@/lib/googleAds/client";
import { resolveRequestOrigin } from "@/lib/url";
import {
  disconnectGoogleAds,
  generateGoogleAdsFeedUrl,
  processGoogleAdsConversionForSale,
  runGoogleAdsValidateOnlyTest,
  validateAndFetchGoogleAdsAccount,
} from "@/lib/db/googleAds";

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

    if (action === "generate_feed_url") {
      const origin = new URL(request.url).origin;
      const res = await generateGoogleAdsFeedUrl({
        userId: user.id,
        conversionName: body?.feed_conversion_name,
        timezone: body?.timezone,
        defaultCurrency: body?.default_currency,
        useCommissionValue: body?.use_commission_value,
        appOrigin: origin,
      });
      return NextResponse.json(res);
    }

    if (action === "disconnect") {
      await disconnectGoogleAds({ userId: user.id });
      return NextResponse.json({
        ok: true,
        message: "Conta Google Ads desconectada.",
      });
    }

    if (action === "verify") {
      const res = await validateAndFetchGoogleAdsAccount(user.id);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    if (action === "validate_only") {
      const res = await runGoogleAdsValidateOnlyTest({
        userId: user.id,
        gclid: body?.gclid,
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    if (action === "retry") {
      const logId = body?.log_id;
      const log = await prisma.conversionLog.findUnique({
        where: { id: logId },
        select: { id: true, user_id: true, sale_id: true },
      });
      if (!log) {
        return NextResponse.json(
          { ok: false, error: "Registro de conversão não encontrado." },
          { status: 404 }
        );
      }
      assertResourceOwnership(user.id, log.user_id);

      const res = await processGoogleAdsConversionForSale({
        saleId: log.sale_id,
        userId: user.id,
      });
      return NextResponse.json({
        ok: Boolean(res.ok),
        status: res.status,
        message: res.ok
          ? "Reprocessamento concluído com sucesso."
          : "Reprocessamento executado; verifique o status no histórico.",
      });
    }

    if (action === "oauth_url") {
      const connection = await prisma.googleConnection.findFirst({
        where: { user_id: user.id },
        orderBy: { created_at: "desc" },
      });
      let creds = {};
      if (connection?.encrypted_credentials) {
        try {
          creds = JSON.parse(decrypt(connection.encrypted_credentials));
        } catch {}
      }

      if (!creds.client_id || !creds.client_secret) {
        return NextResponse.json(
          {
            ok: false,
            error: "Salve o OAuth Client ID e Client Secret antes de iniciar o OAuth 2.0.",
          },
          { status: 400 }
        );
      }

      const origin = resolveRequestOrigin(request);
      const redirectUri = `${origin}/api/google-ads/oauth/callback`;
      const state = crypto.randomBytes(16).toString("hex");
      const url = buildGoogleOAuthUrl({
        clientId: creds.client_id,
        redirectUri,
        state,
      });

      const response = NextResponse.json({ ok: true, url, redirectUri });
      response.cookies.set("gads_oauth_state", state, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 600,
      });
      return response;
    }

    return NextResponse.json(
      { ok: false, error: "Ação inválida." },
      { status: 400 }
    );
  } catch (error) {
    console.error("[API POST /api/google-ads/actions]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao executar ação." },
      { status: 500 }
    );
  }
}
