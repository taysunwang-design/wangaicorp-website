import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "@/app/lib/office-auth";

const RECORD_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const ACTIONS = {
  Approved: "approve",
  Rejected: "reject",
  Paid: "paid"
} as const;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json(
      { ok: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  const [{ id }, access, session] = await Promise.all([
    context.params,
    verifyOfficeAccess(),
    auth()
  ]);

  if (
    !RECORD_ID_PATTERN.test(id) ||
    !access.ok ||
    !session.userId ||
    !access.account.permissions.includes("account_admin")
  ) {
    return NextResponse.json(
      { ok: false, message: "Secure Finance access is unavailable." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { status?: keyof typeof ACTIONS }
    | null;
  const action = body?.status ? ACTIONS[body.status] : undefined;

  if (!action) {
    return NextResponse.json(
      { ok: false, message: "Invalid Finance status." },
      { status: 400 }
    );
  }

  const apiBaseUrl = process.env.WANG_CORP_API_BASE_URL?.replace(/\/$/, "");
  const token = await session.getToken();

  if (!apiBaseUrl || !token) {
    return NextResponse.json(
      { ok: false, message: "The Finance service is not configured." },
      { status: 503 }
    );
  }

  try {
    const response = await fetch(
      `${apiBaseUrl}/office/finance/${encodeURIComponent(id)}/${action}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10_000)
      }
    );
    const payload = await response.json().catch(() => null);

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
