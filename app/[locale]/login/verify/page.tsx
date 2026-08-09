import { redirect } from "next/navigation";

type LegacyVerifyPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function LegacyVerifyPage({ params }: LegacyVerifyPageProps) {
  const { locale } = await params;
  redirect(`/${locale}/login`);
}
