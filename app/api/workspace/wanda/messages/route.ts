import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

import { verifyApprovedWorkspaceAccess } from "@/app/lib/office-auth";

const WANDA_TIMEOUT_MS = 45_000;
const MAX_MESSAGE_LENGTH = 2_000;

async function getWandaSession() {
  const [access, session] = await Promise.all([
    verifyApprovedWorkspaceAccess(),
    auth()
  ]);

  if (!access.ok || !session.userId) {
    return { ok: false as const, status: access.ok ? 401 : 403 };
  }

  const apiBaseUrl = process.env.WANG_CORP_API_BASE_URL?.replace(/\/$/, "");
  const token = await session.getToken();

  if (!apiBaseUrl || !token) {
    return { ok: false as const, status: 503 };
  }

  return { ok: true as const, apiBaseUrl, token };
}

async function readPayload(response: Response) {
  return (await response.json().catch(() => null)) as unknown;
}

export async function GET() {
  const session = await getWandaSession();

  if (!session.ok) {
    return NextResponse.json(
      { ok: false, message: "Secure Wanda access is unavailable." },
      { status: session.status }
    );
  }

  try {
    const response = await fetch(`${session.apiBaseUrl}/wanda/messages`, {
      headers: { Authorization: `Bearer ${session.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(WANDA_TIMEOUT_MS)
    });

    return NextResponse.json(
      (await readPayload(response)) ?? {
        ok: false,
        message: "Invalid Wanda response."
      },
      {
        status: response.status,
        headers: { "Cache-Control": "no-store" }
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, message: "Wanda is temporarily unavailable." },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json(
      { ok: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  const session = await getWandaSession();

  if (!session.ok) {
    return NextResponse.json(
      { ok: false, message: "Secure Wanda access is unavailable." },
      { status: session.status }
    );
  }

  let body: { message?: unknown; context?: unknown; accessRegion?: unknown };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid request body." },
      { status: 400 }
    );
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const context = typeof body.context === "string" ? body.context.trim() : "";
  const accessRegion =
    body.accessRegion === "china" || body.accessRegion === "international"
      ? body.accessRegion
      : undefined;

  if (!message || message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      {
        ok: false,
        message: `Message must contain 1 to ${MAX_MESSAGE_LENGTH} characters.`
      },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(`${session.apiBaseUrl}/wanda/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message,
        ...(context ? { context } : {}),
        ...(accessRegion ? { accessRegion } : {})
      }),
      signal: AbortSignal.timeout(WANDA_TIMEOUT_MS)
    });

    return NextResponse.json(
      (await readPayload(response)) ?? {
        ok: false,
        message: "Invalid Wanda response."
      },
      {
        status: response.status,
        headers: { "Cache-Control": "no-store" }
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, message: "Wanda is temporarily unavailable." },
      { status: 503 }
    );
  }
}
