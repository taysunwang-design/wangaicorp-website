import { timingSafeEqual } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeAccess } from "@/app/lib/office-auth";
import {
  createZohoMailConnection,
  exchangeZohoAuthorizationCode,
  getZohoOAuthConfig,
  isZohoMailboxKind,
  resolveZohoDataCenter,
  sanitizeAccountsServer,
  ZOHO_COMPANY_MAILBOX,
  type ZohoMailboxKind,
  ZohoMailboxMismatchError
} from "@/app/lib/zoho-mail";

const OAUTH_COOKIE = "wang_zoho_oauth";
const MAILBOX_MISMATCH_COOKIE = "wang_zoho_mailbox_mismatch";
const SUPPORTED_LOCALES = new Set(["en", "tr", "zh"]);

type OAuthCookie = {
  state: string;
  codeVerifier: string;
  locale: string;
  mailboxKind: ZohoMailboxKind;
};

function decodeOAuthCookie(value: string | undefined): OAuthCookie | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8")
    ) as Partial<OAuthCookie>;

    if (
      typeof parsed.state !== "string" ||
      typeof parsed.codeVerifier !== "string" ||
      typeof parsed.locale !== "string"
    ) {
      return null;
    }

    return {
      state: parsed.state,
      codeVerifier: parsed.codeVerifier,
      locale: SUPPORTED_LOCALES.has(parsed.locale) ? parsed.locale : "en",
      mailboxKind: isZohoMailboxKind(parsed.mailboxKind)
        ? parsed.mailboxKind
        : "personal"
    };
  } catch {
    return null;
  }
}

function statesMatch(expected: string, received: string | null) {
  if (!received) {
    return false;
  }

  const expectedValue = Buffer.from(expected);
  const receivedValue = Buffer.from(received);

  return (
    expectedValue.length === receivedValue.length &&
    timingSafeEqual(expectedValue, receivedValue)
  );
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const oauthCookie = decodeOAuthCookie(cookieStore.get(OAUTH_COOKIE)?.value);
  const locale = oauthCookie?.locale || "en";
  const mailUrl = new URL(`/${locale}/office/mail`, request.url);
  const clearCookie = () => cookieStore.delete(OAUTH_COOKIE);

  if (!oauthCookie) {
    mailUrl.searchParams.set("error", "invalid-session");
    return NextResponse.redirect(mailUrl);
  }

  const access = await verifyOfficeAccess();
  const { userId } = await auth();

  if (!access.ok || !userId) {
    clearCookie();
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url));
  }

  const expectedMailbox =
    oauthCookie.mailboxKind === "company"
      ? ZOHO_COMPANY_MAILBOX
      : access.account.email;
  mailUrl.searchParams.set("mailbox", expectedMailbox);

  if (
    !statesMatch(
      oauthCookie.state,
      request.nextUrl.searchParams.get("state")
    )
  ) {
    clearCookie();
    mailUrl.searchParams.set("error", "invalid-session");
    return NextResponse.redirect(mailUrl);
  }

  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");
  const config = getZohoOAuthConfig();
  const callbackAccountsServer = sanitizeAccountsServer(
    request.nextUrl.searchParams.get("accounts-server")
  );
  const dataCenter = resolveZohoDataCenter(
    request.nextUrl.searchParams.get("location"),
    callbackAccountsServer || config?.accountsBaseUrl || null
  );

  if (oauthError || !code || !config || !dataCenter) {
    clearCookie();
    mailUrl.searchParams.set(
      "error",
      oauthError === "access_denied" ? "access-denied" : "connection-failed"
    );
    return NextResponse.redirect(mailUrl);
  }

  try {
    const tokens = await exchangeZohoAuthorizationCode({
      code,
      codeVerifier: oauthCookie.codeVerifier,
      accountsServer: dataCenter.accounts,
      config
    });

    await createZohoMailConnection({
      userId,
      expectedEmail: expectedMailbox,
      mailboxKind: oauthCookie.mailboxKind,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
      accountsServer: dataCenter.accounts,
      mailApiBaseUrl: dataCenter.mail
    });

    clearCookie();
    mailUrl.searchParams.set("connected", oauthCookie.mailboxKind);
    return NextResponse.redirect(mailUrl);
  } catch (error) {
    clearCookie();
    const isMailboxMismatch = error instanceof ZohoMailboxMismatchError;

    if (isMailboxMismatch) {
      cookieStore.set(
        MAILBOX_MISMATCH_COOKIE,
        Buffer.from(
          JSON.stringify({
            availableAddresses: error.availableAddresses,
            expectedEmail: expectedMailbox
          }),
          "utf8"
        ).toString("base64url"),
        {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          maxAge: 300,
          path: `/${locale}/office/mail`
        }
      );
    }

    mailUrl.searchParams.set(
      "error",
      isMailboxMismatch ? "mailbox-mismatch" : "connection-failed"
    );
    return NextResponse.redirect(mailUrl);
  }
}
