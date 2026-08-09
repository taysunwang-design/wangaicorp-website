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

      <main className="platform-page">
        <section className="platform-hero">
          <p className="platform-label">SECURE ACCESS</p>
          <h1 className="platform-title">WANG CORP. Sign In</h1>
          <p className="platform-description">
            Sign in with your approved company account. Your workspace is
            selected only after the Wang Corp backend verifies your role.
          </p>
        </section>

        <section className="secure-web-login">
          <SignIn
            routing="hash"
            forceRedirectUrl={`/${locale}/workspace`}
            withSignUp={false}
          />
        </section>
      </main>
    </>
  );
}
