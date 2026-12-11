import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { resolveGoogleClickIdentifier } from "@/lib/db/googleAds";

export const dynamic = "force-dynamic";

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function safeCompareHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function csvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatCsvDateTime(dateInput, timeZone = "America/Sao_Paulo") {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(date);

    const get = (type) => parts.find((p) => p.type === type)?.value || "00";
    const hour = get("hour") === "24" ? "00" : get("hour");
    return `${get("year")}-${get("month")}-${get("day")} ${hour}:${get("minute")}:${get("second")}`;
  } catch {
    const iso = date.toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
  }
}

/**
 * Feed CSV HTTPS para importação agendada diária no Google Ads
 * (Metas -> Conversões -> Uploads -> Programações -> HTTPS).
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const uid = searchParams.get("uid") || "";
    const token = searchParams.get("t") || "";
    const daysRaw = Number(searchParams.get("days") || 30);
    const days = Math.min(90, Math.max(1, Number.isFinite(daysRaw) ? daysRaw : 30));

    if (!uid || !token) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const connection = await prisma.googleConnection.findFirst({
      where: { user_id: uid },
      orderBy: { created_at: "desc" },
    });

    if (
      !connection ||
      !connection.feed_token_hash ||
      !safeCompareHex(hashToken(token), connection.feed_token_hash)
    ) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const since = new Date();
    since.setDate(since.getDate() - days);

    const allowedStatuses = (connection.send_statuses || "APPROVED")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const sales = await prisma.sale.findMany({
      where: {
        user_id: uid,
        sale_status: { in: allowedStatuses.length ? allowedStatuses : ["APPROVED"] },
        sale_date: { gte: since },
        click_id: { not: null },
      },
      orderBy: { sale_date: "desc" },
      include: {
        click: {
          select: { gclid: true, gbraid: true, wbraid: true },
        },
      },
    });

    const tz = connection.timezone || "America/Sao_Paulo";
    const conversionName = connection.feed_conversion_name || "Compra Afiliado";

    const lines = [
      `Parameters:TimeZone=${tz}`,
      "Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency,Order ID",
    ];

    for (const sale of sales) {
      const identifier = resolveGoogleClickIdentifier(sale.click);
      if (!identifier) continue;

      const value =
        connection.use_commission_value === false
          ? Number(sale.sale_amount)
          : Number(sale.commission_amount ?? sale.sale_amount);

      const currency = (
        sale.currency ||
        connection.default_currency ||
        "USD"
      ).toUpperCase();

      lines.push(
        [
          csvCell(identifier.value),
          csvCell(conversionName),
          csvCell(formatCsvDateTime(sale.sale_date, tz)),
          csvCell(value.toFixed(2)),
          csvCell(currency),
          csvCell(sale.transaction_id),
        ].join(",")
      );
    }

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'inline; filename="pandoratracking-google-ads.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[API GET /api/google-ads/feed]", error?.message);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
