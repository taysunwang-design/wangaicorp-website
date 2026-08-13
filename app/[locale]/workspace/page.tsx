import { redirect } from "next/navigation";
import { verifyApprovedWorkspaceAccess } from "../../lib/office-auth";

type WorkspaceEntryPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function WorkspaceEntryPage({
  params
}: WorkspaceEntryPageProps) {
  const { locale } = await params;
  const access = await verifyApprovedWorkspaceAccess();

  if (!access.ok && access.reason === "unauthenticated") {
    redirect(`/${locale}/login`);
  }

  if (access.ok && access.account.role === "personnel") {
    redirect(`/${locale}/office`);
  }

  if (
    access.ok &&
    ["client", "supplier", "trader"].includes(access.account.role)
  ) {
    redirect(`/${locale}/portal`);
  }

  return (
    <main className="office-access-locked">
      <section className="office-access-locked-card">
        <p className="office-label">Secure workspace</p>
        <h1>Workspace access is limited</h1>
        <p>
          {!access.ok && access.reason === "unavailable"
            ? "The secure account service is temporarily unavailable. No workspace data has been opened."
            : "This approved account type does not have a web workspace yet. Use the Wang Corp mobile app or contact Wang Corp support."}
        </p>
        <a href={`/${locale}/login`}>Return to secure sign in</a>
      </section>
    </main>
  );
}
