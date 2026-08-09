import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "../../../../lib/office-auth";
import {
  getZohoMailFolder,
  isZohoMailFolderKey,
  ZOHO_COMPANY_MAILBOX
} from "../../../../lib/zoho-mail";

export async function GET(request: NextRequest) {
  const [access, session] = await Promise.all([verifyOfficeAccess(), auth()]);

  if (!access.ok || !session.userId) {
    return NextResponse.json(
      { ok: false, message: "Secure mail access is unavailable." },
      { status: access.ok ? 401 : access.reason === "unavailable" ? 503 : 403 }
    );
  }

  const mailbox = request.nextUrl.searchParams
    .get("mailbox")
    ?.trim()
    .toLowerCase();
  const folder = request.nextUrl.searchParams.get("folder")?.trim().toLowerCase();
  const approvedEmail = access.account.email.trim().toLowerCase();

  if (
    !mailbox ||
    (mailbox !== approvedEmail && mailbox !== ZOHO_COMPANY_MAILBOX) ||
    !isZohoMailFolderKey(folder)
  ) {
    return NextResponse.json(
      { ok: false, message: "Invalid mailbox or folder." },
      { status: 400 }
    );
  }

  const result = await getZohoMailFolder(
    session.userId,
    access.account.email,
    mailbox,
    folder
  );

  if (result.status !== "connected") {
    return NextResponse.json(
      {
        ok: false,
        message:
          result.status === "error"
            ? result.message
            : "This mailbox is not connected."
      },
      { status: result.status === "disconnected" ? 409 : 502 }
    );
  }

  return NextResponse.json(
    { ok: true, ...result },
    { headers: { "Cache-Control": "no-store" } }
  );
}
