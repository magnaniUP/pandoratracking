import { NextResponse } from "next/server";
import { processIncomingPostback } from "@/lib/db/postbacks";

export const dynamic = "force-dynamic";

// Rate limiter simples em memória por postbackId (proteção contra abuso)
const rateBucket = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 120;

function checkRateLimit(key) {
  const now = Date.now();
  const entry = rateBucket.get(key) || { count: 0, resetAt: now + WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + WINDOW_MS;
  }
  entry.count += 1;
  rateBucket.set(key, entry);
  return entry.count <= MAX_REQUESTS_PER_WINDOW;
}

async function handleRequest(request, { params }, httpMethod) {
  const postbackId = params?.id ? String(params.id).trim() : "";
  if (!postbackId) {
    return NextResponse.json(
      { ok: false, error: "ID de postback ausente." },
      { status: 400 }
    );
  }

  if (!checkRateLimit(postbackId)) {
    return NextResponse.json(
      { ok: false, error: "Limite de requisições excedido." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const queryObj = Object.fromEntries(searchParams.entries());

  let bodyObj = {};
  if (httpMethod === "POST") {
    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    try {
      if (contentType.includes("application/json")) {
        bodyObj = await request.json();
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        const text = await request.text();
        bodyObj = Object.fromEntries(new URLSearchParams(text).entries());
      } else {
        const text = await request.text();
        if (text) {
          try {
            bodyObj = JSON.parse(text);
          } catch {
            bodyObj = Object.fromEntries(new URLSearchParams(text).entries());
          }
        }
      }
    } catch {
      return NextResponse.json(
        { ok: false, error: "Corpo da requisição inválido." },
        { status: 400 }
      );
    }
  }

  const mergedPayload = { ...queryObj, ...(bodyObj && typeof bodyObj === "object" ? bodyObj : {}) };
  const token =
    queryObj.t || queryObj.token || request.headers.get("x-postback-token") || null;

  try {
    const result = await processIncomingPostback({
      postbackId,
      token,
      httpMethod,
      payload: mergedPayload,
    });

    return NextResponse.json(result, { status: result.httpStatus || 200 });
  } catch (error) {
    console.error("[API /api/postback/[id]] Erro:", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro interno ao processar postback." },
      { status: 500 }
    );
  }
}

export async function GET(request, context) {
  return handleRequest(request, context, "GET");
}

export async function POST(request, context) {
  return handleRequest(request, context, "POST");
}
