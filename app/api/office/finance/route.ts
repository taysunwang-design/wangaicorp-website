import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "@/app/lib/office-auth";

const FINANCE_TIMEOUT_MS = 10_000;

async function getFinanceSession() {
  const [access, session] = await Promise.all([verifyOfficeAccess(), auth()]);

  if (!access.ok || !session.userId) {
    return { ok: false as const, status: access.ok ? 401 : 403 };
  }

  if (!access.account.permissions.includes("account_admin")) {
    return { ok: false as const, status: 403 };
  }

  const apiBaseUrl = process.env.WANG_CORP_API_BASE_URL?.replace(/\/$/, "");
  const token = await session.getToken();

  if (!apiBaseUrl || !token) {
    return { ok: false as const, status: 503 };
  }

  return { ok: true as const, apiBaseUrl, token };
}

async function readPayload(response: Response) {
  return (await response.json().catch(() => null)) as Record<string, unknown> | null;
}

export async function GET() {
  const session = await getFinanceSession();

  if (!session.ok) {
    return NextResponse.json(
      { ok: false, message: "Secure Finance access is unavailable." },
      { status: session.status }
    );
  }

  try {
    const response = await fetch(`${session.apiBaseUrl}/office/finance`, {
      headers: { Authorization: `Bearer ${session.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(FINANCE_TIMEOUT_MS)
    });
    const payload = await readPayload(response);

    return NextResponse.json(payload ?? { ok: false, message: "Invalid Finance response." }, {
      status: response.status,
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "The Finance service is temporarily unavailable." },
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

  const session = await getFinanceSession();
  if (!session.ok) {
    return NextResponse.json(
      { ok: false, message: "Secure Finance access is unavailable." },
      { status: session.status }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid request body." },
      { status: 400 }
    );
  }

  if (body.type !== "Income" && body.type !== "Expense") {
    return NextResponse.json(
      { ok: false, message: "type must be Income or Expense." },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(
      `${session.apiBaseUrl}/office/finance/${body.type.toLowerCase()}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(FINANCE_TIMEOUT_MS)
      }
    );
    const payload = await readPayload(response);

    return NextResponse.json(payload ?? { ok: false, message: "Invalid Finance response." }, {
      status: response.status,
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "The Finance service is temporarily unavailable." },
      { status: 503 }
    );
  }
}
