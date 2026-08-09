"use client";

import { useState } from "react";
import { UserButton, useUser } from "@clerk/nextjs";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import NavBusinessClock from "./NavBusinessClock";
import NavWorldClock from "./NavWorldClock";
import NavBusinessCalendar from "./NavBusinessCalendar";
import NavHolidayTicker from "./NavHolidayTicker";

export default function Navbar() {
  const locale = useLocale();
  const nav = useTranslations("Nav");
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { isLoaded, isSignedIn, user } = useUser();
  const emailAccountName = user?.primaryEmailAddress?.emailAddress
    .split("@")[0]
    .split("+")[0];
  const accountName =
    user?.fullName ||
    user?.firstName ||
    user?.username?.split("+")[0] ||
    emailAccountName ||
    "Account";

  const switchLanguage = (newLocale: string) => {
    const segments = pathname.split("/");
    segments[1] = newLocale;
    window.location.href = segments.join("/");
  };

  return (
    <nav className="navbar">
      <a href={`/${locale}`} className="logo-text">
        WANG CORP.
      </a>

      <div className={`nav-collapsible ${isOpen ? "open" : ""}`}>
        <div className="nav-widget-wrap">
          <div className="nav-widget-group">
            <NavBusinessClock />
            <NavWorldClock />
            <NavBusinessCalendar />
          </div>

          <NavHolidayTicker />
        </div>

        <div className="nav-main-links">
          <a href={`/${locale}`} onClick={() => setIsOpen(false)}>
            {nav("home")}
          </a>
          <a href={`/${locale}/about`} onClick={() => setIsOpen(false)}>
            {nav("about")}
          </a>
          <a href={`/${locale}/services`} onClick={() => setIsOpen(false)}>
            {nav("services")}
          </a>
          <a href={`/${locale}/platform`} onClick={() => setIsOpen(false)}>
            {nav("platform")}
          </a>
          <a href={`/${locale}/news`} onClick={() => setIsOpen(false)}>
            {nav("news")}
          </a>
          <a href={`/${locale}/contact`} onClick={() => setIsOpen(false)}>
            {nav("contact")}
          </a>
        </div>
      </div>

      <div className="nav-persistent-actions">
        {isLoaded && isSignedIn ? (
          <div className="nav-account-control">
            <a href={`/${locale}/workspace`} className="nav-account-name">
              {accountName}
            </a>
            <UserButton />
          </div>
        ) : (
          <a href={`/${locale}/login`} className="login-button">
            {nav("login")}
          </a>
        )}

        <select
          className="language-selector"
          value={locale}
          onChange={(e) => switchLanguage(e.target.value)}
        >
          <option value="en">EN</option>
          <option value="tr">TR</option>
          <option value="zh">中文</option>
        </select>

        <button
          className="mobile-menu-button"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
          type="button"
        >
          {isOpen ? "×" : "☰"}
        </button>
      </div>
    </nav>
  );
}
