import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { decrypt, encrypt } from "@/lib/crypto";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { exchangeOAuthCode } from "@/lib/googleAds/client";
import { resolveRequestOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const origin = resolveRequestOrigin(request);
  const redirectBase = `${origin}/google-ads`;

  if (oauthError) {
    return NextResponse.redirect(
      `${redirectBase}?oauth_error=${encodeURIComponent(oauthError)}`
    );
  }

  const savedState = request.cookies.get("gads_oauth_state")?.value;
  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(
      `${redirectBase}?oauth_error=invalid_state`
    );
  }

  const { authenticated, user } = await getAuthenticatedUser();
  if (!authenticated || !user?.id) {
    return NextResponse.redirect(`${url.origin}/login`);
  }

  const connection = await prisma.googleConnection.findFirst({
    where: { user_id: user.id },
    orderBy: { created_at: "desc" },
  });

  if (!connection?.encrypted_credentials) {
    return NextResponse.redirect(
      `${redirectBase}?oauth_error=missing_config`
    );
  }

  let creds = {};
  try {
    creds = JSON.parse(decrypt(connection.encrypted_credentials));
  } catch {
    return NextResponse.redirect(
      `${redirectBase}?oauth_error=invalid_credentials`
    );
  }

  const redirectUri = `${origin}/api/google-ads/oauth/callback`;
  const exchanged = await exchangeOAuthCode({
    code,
    clientId: creds.client_id,
    clientSecret: creds.client_secret,
    redirectUri,
  });

  if (!exchanged.ok) {
    await prisma.googleConnection.update({
      where: { id: connection.id },
      data: {
        connection_status: "INVALID_CREDENTIALS",
        last_error: exchanged.message,
      },
    });
    return NextResponse.redirect(
      `${redirectBase}?oauth_error=${encodeURIComponent(exchanged.message)}`
    );
  }

  const updatedCreds = {
    ...creds,
    ...(exchanged.refreshToken && { refresh_token: exchanged.refreshToken }),
  };

  await prisma.googleConnection.update({
    where: { id: connection.id },
    data: {
      encrypted_credentials: encrypt(JSON.stringify(updatedCreds)),
      connection_status: "AWAITING_AUTH",
      last_error: null,
    },
  });

  const res = NextResponse.redirect(`${redirectBase}?oauth_success=1`);
  res.cookies.delete("gads_oauth_state");
  return res;
}
