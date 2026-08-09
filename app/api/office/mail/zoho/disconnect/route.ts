import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "@/app/lib/office-auth";
import {
  disconnectZohoMail,
  isZohoMailboxKind
} from "@/app/lib/zoho-mail";

const SUPPORTED_LOCALES = new Set(["en", "tr", "zh"]);

export async function POST(request: NextRequest) {
  const requestOrigin = new URL(request.url).origin;
  const submittedOrigin = request.headers.get("origin");

  if (submittedOrigin !== requestOrigin) {
    return NextResponse.json(
      { ok: false, message: "Invalid request origin" },
      { status: 403 }
    );
  }

  const access = await verifyOfficeAccess();
  const { userId } = await auth();
  const formData = await request.formData();
  const requestedLocale = formData.get("locale");
  const requestedMailboxKind = formData.get("mailboxKind");
  const mailboxKind = isZohoMailboxKind(requestedMailboxKind)
    ? requestedMailboxKind
    : "personal";
  const locale =
    typeof requestedLocale === "string" &&
    SUPPORTED_LOCALES.has(requestedLocale)
      ? requestedLocale
      : "en";

  if (!access.ok || !userId) {
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url), 303);
  }

  await disconnectZohoMail(userId, mailboxKind);

  return NextResponse.redirect(
    new URL(
      `/${locale}/office/mail?disconnected=${mailboxKind}`,
      request.url
    ),
    303
  );
}
