import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "../../../../lib/office-auth";
import {
  getZohoMessageContent,
  isZohoMailFolderKey,
  ZOHO_COMPANY_MAILBOX
} from "../../../../lib/zoho-mail";

const MESSAGE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export async function GET(request: NextRequest) {
  const [access, session] = await Promise.all([verifyOfficeAccess(), auth()]);

  if (!access.ok || !session.userId) {
    return NextResponse.json(
      { ok: false, message: "Secure mail access is unavailable." },
      { status: access.ok ? 401 : access.reason === "unavailable" ? 503 : 403 }
    );
  }

  const mailbox = request.nextUrl.searchParams.get("mailbox")?.trim().toLowerCase();
  const messageId = request.nextUrl.searchParams.get("message")?.trim() || "";
  const folder = request.nextUrl.searchParams.get("folder")?.trim().toLowerCase();
  const approvedEmail = access.account.email.trim().toLowerCase();

  if (
    !mailbox ||
    (mailbox !== approvedEmail && mailbox !== ZOHO_COMPANY_MAILBOX) ||
    !isZohoMailFolderKey(folder) ||
    !MESSAGE_ID_PATTERN.test(messageId)
  ) {
    return NextResponse.json(
      { ok: false, message: "Invalid mailbox or message." },
      { status: 400 }
    );
  }

  const result = await getZohoMessageContent(
    session.userId,
    access.account.email,
    mailbox,
    folder,
    messageId
  );

  if (result.status !== "connected") {
    return NextResponse.json(
      { ok: false, message: result.message },
      { status: 502 }
    );
  }

  return NextResponse.json(
    { ok: true, messageId: result.messageId, content: result.content },
    { headers: { "Cache-Control": "no-store" } }
  );
}
