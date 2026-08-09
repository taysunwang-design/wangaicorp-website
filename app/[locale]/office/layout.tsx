import { SignOutButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { verifyOfficeAccess } from "../../lib/office-auth";

type OfficeRouteLayoutProps = Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>;

export default async function OfficeRouteLayout({
  children,
  params
}: OfficeRouteLayoutProps) {
  const { locale } = await params;
  const access = await verifyOfficeAccess();

  if (!access.ok && access.reason === "unauthenticated") {
    redirect(`/${locale}/login`);
  }

  if (!access.ok) {
    return (
      <main className="office-access-locked">
        <section className="office-access-locked-card">
          <p className="office-label">Secure access</p>
          <h1>Office access is locked</h1>
          <p>
            {access.reason === "unavailable"
              ? "The secure account service is temporarily unavailable. No Office data has been opened."
              : "This account is not approved for the Wang Corp Office workspace."}
          </p>
          <SignOutButton redirectUrl={`/${locale}/login`}>
            <button type="button">Sign out and switch account</button>
          </SignOutButton>
        </section>
      </main>
    );
  }

  return children;
}
