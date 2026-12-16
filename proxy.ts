import { clerkMiddleware } from "@clerk/nextjs/server";
import createMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";

const intlMiddleware = createMiddleware({
  locales: ["en", "tr", "zh"],
  defaultLocale: "en",
  localeDetection: false
});

export default clerkMiddleware((_auth, request) => {
  const pathname = request.nextUrl.pathname;

  if (
    pathname === "/app-ads.txt" ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/__clerk/")
  ) {
    return NextResponse.next();
  }

  return intlMiddleware(request);
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)"
  ]
};
