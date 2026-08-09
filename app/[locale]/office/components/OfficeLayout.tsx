"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { useRouter, useParams, usePathname } from "next/navigation";
import { useState } from "react";

type OfficeLayoutProps = {
  children: React.ReactNode;
  title: string;
  label?: string;
};

const officeLinks = [
  { label: "Dashboard", path: "/office" },
  { label: "Mail Center", path: "/office/mail" },
  { label: "Office Chat", path: "/office/chat" },
  { label: "AI Assistant", path: "/office/ai" },
  { label: "Tasks", path: "/office/tasks" },
  { label: "Reminders", path: "/office/reminders" },
  { label: "Personnel", path: "/office/personnel" },
  { label: "Contacts", path: "/office/contacts" },
  { label: "Projects", path: "/office/projects" },
  { label: "RFQs", path: "/office/rfqs" },
  { label: "Finance", path: "/office/finance" },
  { label: "Documents", path: "/office/documents" },
  { label: "Settings", path: "/office/settings" }
];

export default function OfficeLayout({
  children,
  title,
  label = "Dashboard"
}: OfficeLayoutProps) {
  const router = useRouter();
  const params = useParams();
  const pathname = usePathname();
  const locale = params.locale || "en";
  const { signOut } = useClerk();
  const { user } = useUser();
  const [isNavigationOpen, setIsNavigationOpen] = useState(false);
  const displayName = user?.fullName || user?.primaryEmailAddress?.emailAddress || "Personnel";
  const email = user?.primaryEmailAddress?.emailAddress || "";

  async function handleLogout() {
    await signOut({ redirectUrl: `/${locale}/login` });
  }

  return (
    <main className="office-page">
      <button
        type="button"
        className={`office-sidebar-backdrop ${isNavigationOpen ? "is-open" : ""}`}
        aria-label="Close Office navigation"
        tabIndex={isNavigationOpen ? 0 : -1}
        onClick={() => setIsNavigationOpen(false)}
      />

      <aside
        className={`office-sidebar ${isNavigationOpen ? "is-open" : ""}`}
        aria-label="Office navigation"
      >
        <button
          type="button"
          className="office-rail-toggle"
          aria-label={isNavigationOpen ? "Collapse Office navigation" : "Expand Office navigation"}
          aria-expanded={isNavigationOpen}
          onClick={() => setIsNavigationOpen((isOpen) => !isOpen)}
        >
          {isNavigationOpen ? "‹" : "›"}
        </button>

        <div className="office-brand">
          <div>
            <div className="office-logo">WANG CORP.</div>
            <div className="office-subtitle">Internal Office</div>
          </div>
        </div>

        <nav className="office-nav">
          {officeLinks.map((link) => {
            const fullPath = `/${locale}${link.path}`;
            const isActive = pathname === fullPath;

            return (
              <button
                key={link.path}
                className={isActive ? "office-nav-active" : ""}
                onClick={() => {
                  setIsNavigationOpen(false);
                  router.push(fullPath);
                }}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

      </aside>

      <section className="office-main">
        <header className="office-header">
          <div>
            <p className="office-label">{label}</p>
            <h1>{title}</h1>
          </div>

          <div className="office-header-user">
            <div className="office-header-user-copy">
              <span>{displayName}</span>
              <small>{email}</small>
            </div>
            <button type="button" onClick={handleLogout}>
              Log Out
            </button>
          </div>
        </header>

        {children}
      </section>
    </main>
  );
}
