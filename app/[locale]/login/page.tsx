import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Navbar from "../components/Navbar";

type LoginPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function LoginPage({ params }: LoginPageProps) {
  const { locale } = await params;
  const { isAuthenticated } = await auth();

  if (isAuthenticated) {
    redirect(`/${locale}/workspace`);
  }

  return (
    <>
      <Navbar />

      <main className="web-access-page">
        <section className="web-access-shell">
          <div className="web-access-intro">
            <p className="platform-label">SECURE BUSINESS NETWORK</p>
            <h1>Enter the Wang Corp workspace.</h1>
            <p className="web-access-lead">
              Your account opens the same approved company workspace on the
              website and in the Wang Corp app.
            </p>

            <div className="web-access-points" aria-label="Workspace access information">
              <div>
                <span>01</span>
                <p>
                  Personnel, client, supplier, and trader access is selected
                  automatically after verification.
                </p>
              </div>
              <div>
                <span>02</span>
                <p>
                  Company data, messages, documents, and Wanda use the same
                  protected backend.
                </p>
              </div>
              <div>
                <span>03</span>
                <p>
                  New users may create an account and complete the appropriate
                  company approval process.
                </p>
              </div>
            </div>

            <p className="web-access-security-note">
              Access level and company scope are never granted by email address
              alone.
            </p>
          </div>

          <div className="web-access-auth">
            <div className="web-access-auth-heading">
              <span>ACCOUNT ACCESS</span>
              <h2>Sign in</h2>
              <p>Continue to your approved workspace.</p>
            </div>

            <SignIn
              routing="hash"
              forceRedirectUrl={`/${locale}/workspace`}
              withSignUp
              appearance={{
                variables: {
                  colorPrimary: "#b8d0c0",
                  colorPrimaryForeground: "#071009",
                  colorBackground: "#0c100e",
                  colorForeground: "#f4f7f5",
                  colorMutedForeground: "rgba(244, 247, 245, 0.62)",
                  colorInput: "#080b09",
                  colorInputForeground: "#f4f7f5",
                  colorNeutral: "white",
                  borderRadius: "14px",
                  fontFamily: "inherit",
                },
                elements: {
                  rootBox: "wang-clerk-root",
                  cardBox: "wang-clerk-card-box",
                  card: "wang-clerk-card",
                  header: "wang-clerk-header",
                  footer: "wang-clerk-footer",
                  formButtonPrimary: "wang-clerk-primary-button",
                  formFieldInput: "wang-clerk-input",
                  footerActionLink: "wang-clerk-link",
                },
              }}
            />
          </div>
        </section>
      </main>
    </>
  );
}
