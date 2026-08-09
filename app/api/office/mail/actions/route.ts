import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "@/app/lib/office-auth";
import {
  isZohoMailAction,
  updateZohoMailMessages,
  ZOHO_COMPANY_MAILBOX
} from "@/app/lib/zoho-mail";

const MESSAGE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_MESSAGES_PER_ACTION = 50;

type ActionBody = {
  mailbox?: unknown;
  action?: unknown;
  messageIds?: unknown;
};

export async function POST(request: NextRequest) {
  const requestOrigin = new URL(request.url).origin;
  const submittedOrigin = request.headers.get("origin");

  if (submittedOrigin !== requestOrigin) {
    return NextResponse.json(
      { ok: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  const [access, session] = await Promise.all([verifyOfficeAccess(), auth()]);

  if (!access.ok || !session.userId) {
    return NextResponse.json(
      { ok: false, message: "Secure mail access is unavailable." },
      { status: access.ok ? 401 : access.reason === "unavailable" ? 503 : 403 }
    );
  }

  let body: ActionBody;

  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid request body." },
      { status: 400 }
    );
  }

  const mailbox = typeof body.mailbox === "string"
    ? body.mailbox.trim().toLowerCase()
    : "";
  const approvedEmail = access.account.email.trim().toLowerCase();
  const messageIds = Array.isArray(body.messageIds)
    ? Array.from(new Set(body.messageIds))
    : [];

  if (
    (mailbox !== approvedEmail && mailbox !== ZOHO_COMPANY_MAILBOX) ||
    !isZohoMailAction(body.action) ||
    messageIds.length === 0 ||
    messageIds.length > MAX_MESSAGES_PER_ACTION ||
    !messageIds.every(
      (messageId): messageId is string =>
        typeof messageId === "string" && MESSAGE_ID_PATTERN.test(messageId)
    )
  ) {
    return NextResponse.json(
      { ok: false, message: "Invalid mailbox action." },
      { status: 400 }
    );
  }

  const result = await updateZohoMailMessages(
    session.userId,
    access.account.email,
    mailbox,
    body.action,
    messageIds
  );

  if (result.status !== "updated") {
    return NextResponse.json(
      { ok: false, message: result.message },
      { status: result.message.startsWith("Reconnect") ? 409 : 502 }
    );
  }

  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}
