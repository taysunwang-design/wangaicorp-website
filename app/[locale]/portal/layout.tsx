import { redirect } from "next/navigation";
import { verifyExternalWorkspaceAccess } from "../../lib/office-auth";

type ClientPortalLayoutProps = Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>;

export default async function ClientPortalLayout({
  children,
  params
}: ClientPortalLayoutProps) {
  const { locale } = await params;
  const access = await verifyExternalWorkspaceAccess();

  if (!access.ok && access.reason === "unauthenticated") {
    redirect(`/${locale}/login`);
  }

  if (!access.ok) {
    return (
      <main className="office-access-locked">
        <section className="office-access-locked-card">
          <p className="office-label">Secure access</p>
          <h1>Workspace access is locked</h1>
          <p>
            {access.reason === "unavailable"
              ? "The secure account service is temporarily unavailable. No Client data has been opened."
              : "This account is not approved for a Wang Corp workspace."}
          </p>
          <a href={`/${locale}/login`}>Return to secure sign in</a>
        </section>
      </main>
    );
  }

  return children;
}
