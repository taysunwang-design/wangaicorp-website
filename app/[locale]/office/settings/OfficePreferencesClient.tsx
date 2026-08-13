"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type OfficeTheme = "dark" | "light";

export default function OfficePreferencesClient() {
  const params = useParams();
  const router = useRouter();
  const routeLocale = typeof params.locale === "string" ? params.locale : "en";
  const [theme, setTheme] = useState<OfficeTheme>(() =>
    typeof window !== "undefined" &&
    localStorage.getItem("wangcorp-office-theme") === "light"
      ? "light"
      : "dark"
  );

  useEffect(() => {
    document.documentElement.dataset.officeTheme = theme;
  }, [theme]);

  function selectTheme(nextTheme: OfficeTheme) {
    setTheme(nextTheme);
    localStorage.setItem("wangcorp-office-theme", nextTheme);
    document.documentElement.dataset.officeTheme = nextTheme;
  }

  function selectLanguage(nextLocale: string) {
    localStorage.setItem("wangcorp-office-language", nextLocale);
    router.replace(`/${nextLocale}/office/settings`);
  }

  return (
    <div className="office-preference-grid">
      <div className="office-settings-card">
        <div className="office-settings-card-header">
          <h3>Language</h3>
          <p>Choose the website workspace language independently on this browser.</p>
        </div>
        <div className="office-choice-row">
          {[
            ["en", "English"],
            ["zh", "中文"],
            ["tr", "Türkçe"]
          ].map(([value, label]) => (
            <button className={routeLocale === value ? "is-selected" : ""} key={value} onClick={() => selectLanguage(value)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="office-settings-card">
        <div className="office-settings-card-header">
          <h3>Appearance</h3>
          <p>Use Wang Corp dark or light mode. The website does not follow the device theme.</p>
        </div>
        <div className="office-choice-row">
          <button className={theme === "dark" ? "is-selected" : ""} onClick={() => selectTheme("dark")}>Dark</button>
          <button className={theme === "light" ? "is-selected" : ""} onClick={() => selectTheme("light")}>Light</button>
        </div>
      </div>
    </div>
  );
}
