"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { useRouter, useParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import WandaWorkspaceAssistant from "../../components/WandaWorkspaceAssistant";
import { officeModules } from "./officeModules";

type OfficeLayoutProps = {
  children: React.ReactNode;
  title: string;
  label?: string;
};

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
  const permissions = Array.isArray(user?.publicMetadata?.permissions)
    ? user.publicMetadata.permissions
    : [];
  const canManageAccounts = permissions.includes("account_admin");
  const visibleGroups = (["Workspace", "Operations", "Management"] as const)
    .map((group) => ({
      group,
      links: officeModules.filter(
        (module) =>
          module.group === group &&
          (!module.managementOnly || canManageAccounts)
      )
    }))
    .filter(({ links }) => links.length > 0);

  useEffect(() => {
    const savedTheme = localStorage.getItem("wangcorp-office-theme");
    document.documentElement.dataset.officeTheme = savedTheme === "light" ? "light" : "dark";
  }, []);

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
          {visibleGroups.map(({ group, links }) => (
            <details
              className="office-nav-group"
              key={group}
              open={
                group === "Workspace" ||
                links.some((link) => pathname === `/${locale}${link.path}`)
              }
            >
              <summary className="office-nav-group-label">{group}</summary>
              <div className="office-nav-group-links">
              {links.map((link) => {
                const fullPath = `/${locale}${link.path}`;
                const isActive = pathname === fullPath;

                return (
                  <button
                    key={link.path}
                    className={isActive ? "office-nav-active" : ""}
                    title={link.description}
                    onClick={() => {
                      setIsNavigationOpen(false);
                      router.push(fullPath);
                    }}
                  >
                    {link.label}
                  </button>
                );
              })}
              </div>
            </details>
          ))}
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

      <WandaWorkspaceAssistant roleLabel="Personnel" />
    </main>
  );
}
