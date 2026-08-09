import { redirect } from "next/navigation";
import { verifyClientPortalAccess } from "../../lib/office-auth";

type ClientPortalLayoutProps = Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>;

export default async function ClientPortalLayout({
  children,
  params
}: ClientPortalLayoutProps) {
  const { locale } = await params;
  const access = await verifyClientPortalAccess();

  if (!access.ok && access.reason === "unauthenticated") {
    redirect(`/${locale}/login`);
  }

  if (!access.ok) {
    return (
      <main className="office-access-locked">
        <section className="office-access-locked-card">
          <p className="office-label">Secure access</p>
          <h1>Client workspace access is locked</h1>
          <p>
            {access.reason === "unavailable"
              ? "The secure account service is temporarily unavailable. No Client data has been opened."
              : "This account is not approved for a Client workspace."}
          </p>
          <a href={`/${locale}/login`}>Return to secure sign in</a>
        </section>
      </main>
    );
  }

  return children;
}
