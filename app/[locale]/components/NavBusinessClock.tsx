"use client";

import { useEffect, useState } from "react";

function formatTime(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default function NavBusinessClock() {
  const [now, setNow] = useState<Date | null>(null);
  const [visitorTimeZone, setVisitorTimeZone] = useState("Local Time");

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      setVisitorTimeZone(
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Local Time"
      );
      setNow(new Date());
    }, 0);

    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, []);

  if (!now) return null;

  return (
    <div className="nav-mini-widget" title={visitorTimeZone}>
      <span className="nav-mini-icon">📍</span>
      <strong>{formatTime(now, visitorTimeZone)}</strong>
    </div>
  );
}
