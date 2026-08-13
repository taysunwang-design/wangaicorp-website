"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale } from "next-intl";

type Holiday = {
  date: string;
  localName: string;
  name: string;
};

type HolidayNotice = {
  countryLabel: string;
  holidayName: string;
  date: string;
};

const worldClockCountryCode = "CN";
const countryLabels: Record<string, { en: string; tr: string; zh: string }> = {
  CN: { en: "China", tr: "Çin", zh: "中国" },
  TR: { en: "Türkiye", tr: "Türkiye", zh: "土耳其" },
  DE: { en: "Germany", tr: "Almanya", zh: "德国" },
  IN: { en: "India", tr: "Hindistan", zh: "印度" },
  BR: { en: "Brazil", tr: "Brezilya", zh: "巴西" },
  US: { en: "USA", tr: "ABD", zh: "美国" },
  SG: { en: "Singapore", tr: "Singapur", zh: "新加坡" },
};

const timeZoneToCountryCode: Record<string, string> = {
  "Asia/Shanghai": "CN",
  "Europe/Istanbul": "TR",
  "Europe/Berlin": "DE",
  "Asia/Kolkata": "IN",
  "America/Sao_Paulo": "BR",
  "America/Chicago": "US",
  "America/New_York": "US",
  "America/Los_Angeles": "US",
  "Asia/Singapore": "SG",
};

const labels = {
  en: {
    upcoming: "Upcoming",
    loading: "Checking upcoming business holidays…",
    noHoliday: "No upcoming business holiday",
  },
  tr: {
    upcoming: "Yaklaşan",
    loading: "Yaklaşan resmi tatiller kontrol ediliyor…",
    noHoliday: "Yaklaşan resmi tatil yok",
  },
  zh: {
    upcoming: "即将到来",
    loading: "正在查询即将到来的商务假日…",
    noHoliday: "暂无即将到来的商务假日",
  },
};

const fixedHolidayFallbacks: Record<string, Array<Omit<Holiday, "localName">>> = {
  CN: [
    { date: "01-01", name: "New Year's Day" },
    { date: "05-01", name: "Labour Day" },
    { date: "10-01", name: "National Day" },
  ],
  TR: [
    { date: "01-01", name: "New Year's Day" },
    { date: "04-23", name: "National Sovereignty and Children's Day" },
    { date: "05-01", name: "Labour and Solidarity Day" },
    { date: "05-19", name: "Commemoration of Atatürk, Youth and Sports Day" },
    { date: "07-15", name: "Democracy and National Unity Day" },
    { date: "08-30", name: "Victory Day" },
    { date: "10-29", name: "Republic Day" },
  ],
};

function getLang(locale: string) {
  if (locale.startsWith("tr")) return "tr";
  if (locale.startsWith("zh")) return "zh";
  return "en";
}

function getLocaleCode(locale: string) {
  if (locale.startsWith("tr")) return "tr-TR";
  if (locale.startsWith("zh")) return "zh-CN";
  return "en-US";
}

function formatShortDate(dateString: string, locale: string) {
  return new Intl.DateTimeFormat(getLocaleCode(locale), {
    month: "short",
    day: "numeric",
  }).format(new Date(`${dateString}T00:00:00`));
}

function getTodayISO() {
  return new Date().toISOString().slice(0, 10);
}

function getCountryLabel(countryCode: string, lang: "en" | "tr" | "zh") {
  return countryLabels[countryCode]?.[lang] || countryCode;
}

async function fetchHolidays(countryCode: string, year: number) {
  try {
    const response = await fetch(
      `https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`
    );

    if (!response.ok) {
      return [];
    }

    return (await response.json()) as Holiday[];
  } catch {
    return [];
  }
}

function getFallbackHolidays(countryCode: string, year: number): Holiday[] {
  return (fixedHolidayFallbacks[countryCode] || []).map((holiday) => ({
    date: `${year}-${holiday.date}`,
    name: holiday.name,
    localName: holiday.name,
  }));
}

export default function NavHolidayTicker() {
  const locale = useLocale();
  const lang = getLang(locale);
  const t = labels[lang];

  const [visitorCountryCode] = useState(() => {
    if (typeof window === "undefined") return "CN";

    const visitorTimeZone =
      Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai";

    return timeZoneToCountryCode[visitorTimeZone] || "CN";
  });
  const [notices, setNotices] = useState<HolidayNotice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const year = useMemo(() => new Date().getFullYear(), []);

  useEffect(() => {
    async function loadUpcomingHolidays() {
      const today = getTodayISO();

      const countryCodes = Array.from(
        new Set([visitorCountryCode, worldClockCountryCode])
      );

      const results = await Promise.all(
        countryCodes.map(async (countryCode) => {
          const remoteHolidays = await fetchHolidays(countryCode, year);
          const holidays = [...remoteHolidays, ...getFallbackHolidays(countryCode, year)]
            .filter(
              (holiday, index, all) =>
                all.findIndex(
                  (candidate) =>
                    candidate.date === holiday.date && candidate.name === holiday.name
                ) === index
            );

          const upcomingHoliday = holidays
            .filter((holiday) => holiday.date >= today)
            .sort((a, b) => a.date.localeCompare(b.date))[0];

          if (!upcomingHoliday) return null;

          return {
            countryLabel: getCountryLabel(countryCode, lang),
            holidayName:
  lang === "zh"
    ? upcomingHoliday.localName || upcomingHoliday.name
    : upcomingHoliday.name || upcomingHoliday.localName,
            date: upcomingHoliday.date,
          };
        })
      );

      setNotices(results.filter(Boolean) as HolidayNotice[]);
      setIsLoading(false);
    }

    loadUpcomingHolidays();
  }, [visitorCountryCode, year, lang]);

  const text = isLoading
    ? t.loading
    : notices.length > 0
      ? `${t.upcoming}: ${notices
          .map(
            (notice) =>
              `${notice.countryLabel} · ${notice.holidayName} · ${formatShortDate(
                notice.date,
                locale
              )}`
          )
          .join("  •  ")}`
      : t.noHoliday;

  return (
    <div className="nav-holiday-ticker" title={text}>
      <span className="nav-holiday-ticker-inner">{text}</span>
    </div>
  );
}
