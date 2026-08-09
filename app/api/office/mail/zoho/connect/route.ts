import { createHash, randomBytes } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "@/app/lib/office-auth";
import {
  getZohoOAuthConfig,
  isZohoMailboxKind
} from "@/app/lib/zoho-mail";

const OAUTH_COOKIE = "wang_zoho_oauth";
const SUPPORTED_LOCALES = new Set(["en", "tr", "zh"]);

export async function GET(request: NextRequest) {
  const access = await verifyOfficeAccess();
  const { userId } = await auth();
  const requestedLocale = request.nextUrl.searchParams.get("locale") || "en";
  const requestedMailboxKind = request.nextUrl.searchParams.get("mailbox");
  const mailboxKind = isZohoMailboxKind(requestedMailboxKind)
    ? requestedMailboxKind
    : "personal";
  const locale = SUPPORTED_LOCALES.has(requestedLocale)
    ? requestedLocale
    : "en";

  if (!access.ok || !userId) {
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url));
  }

  const config = getZohoOAuthConfig();

  if (!config || !process.env.ZOHO_MAIL_TOKEN_ENCRYPTION_KEY) {
    return NextResponse.redirect(
      new URL(`/${locale}/office/mail?error=not-configured`, request.url)
    );
  }

  const state = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(48).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  const cookieStore = await cookies();
  const cookieValue = Buffer.from(
    JSON.stringify({ state, codeVerifier, locale, mailboxKind }),
    "utf8"
  ).toString("base64url");

  cookieStore.set(OAUTH_COOKIE, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 10 * 60,
    path: "/api/office/mail/zoho"
  });

  const authorizationUrl = new URL(
    "/oauth/v2/auth",
    `${config.accountsBaseUrl}/`
  );
  authorizationUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope:
      "ZohoMail.accounts.READ,ZohoMail.folders.READ,ZohoMail.messages.READ,ZohoMail.messages.UPDATE,ZohoMail.messages.CREATE",
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256"
  }).toString();

  return NextResponse.redirect(authorizationUrl);
}
