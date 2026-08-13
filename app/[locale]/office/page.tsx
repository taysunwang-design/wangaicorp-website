import Link from "next/link";
import { getOfficeApi } from "../../lib/office-api";
import { verifyOfficeAccess } from "../../lib/office-auth";
import OfficeLayout from "./components/OfficeLayout";

type OfficePageProps = { params: Promise<{ locale: string }> };

export default async function OfficePage({ params }: OfficePageProps) {
  const { locale } = await params;
  const access = await verifyOfficeAccess();
  const canManage = access.ok && access.account.permissions.includes("account_admin");
  const [requests, companies, documents, approvals] = await Promise.all([
    getOfficeApi<Record<string, unknown>[]>("/office/requests"),
    getOfficeApi<Record<string, unknown>[]>("/companies"),
    getOfficeApi<Record<string, unknown>[]>("/documents"),
    canManage
      ? getOfficeApi<Record<string, unknown>[]>("/office/approvals")
      : Promise.resolve({ ok: true as const, data: [] })
  ]);
  const pendingApprovals = approvals.ok
    ? approvals.data.filter((record) => record.status === "Pending Review" || record.status === "Partner Review").length
    : 0;
  return (
    <OfficeLayout title="Wang Corp Workspace" label="Live Dashboard">
      <section className="office-summary-grid">
        <div className="office-stat-card"><span>Open requests</span><strong>{requests.ok ? requests.data.filter((item) => item.status !== "Archived").length : "—"}</strong><p>Active business requests.</p></div>
        <div className="office-stat-card"><span>Companies</span><strong>{companies.ok ? companies.data.length : "—"}</strong><p>Shared directory records.</p></div>
        <div className="office-stat-card"><span>Documents</span><strong>{documents.ok ? documents.data.length : "—"}</strong><p>Accessible cloud files.</p></div>
        {canManage && <div className="office-stat-card"><span>Pending approvals</span><strong>{pendingApprovals}</strong><p>Registrations awaiting review.</p></div>}
      </section>

      <section className="office-content-grid">
        <div className="office-panel">
          <div className="office-panel-header"><div><h2>Needs attention</h2><p className="office-panel-subtitle">Items currently waiting for personnel action.</p></div></div>
          <div className="office-dashboard-list">
            <Link href={`/${locale}/office/requests`}><span>Open requests</span><strong>{requests.ok ? requests.data.filter((item) => item.status !== "Archived").length : "—"}</strong></Link>
            {canManage && <Link href={`/${locale}/office/approvals`}><span>Account approvals</span><strong>{pendingApprovals}</strong></Link>}
            <Link href={`/${locale}/office/notifications`}><span>All notifications</span><strong>Open</strong></Link>
          </div>
        </div>
        <div className="office-panel">
          <div className="office-panel-header"><div><h2>Quick access</h2><p className="office-panel-subtitle">Frequently used company tools.</p></div></div>
          <div className="office-actions office-dashboard-actions">
            <Link href={`/${locale}/office/mail`}>Mail</Link>
            <Link href={`/${locale}/office/chat`}>Messages</Link>
            <Link href={`/${locale}/office/companies`}>Companies</Link>
            <Link href={`/${locale}/office/projects`}>Projects</Link>
            <Link href={`/${locale}/office/documents`}>Documents</Link>
            <Link href={`/${locale}/office/settings`}>Settings</Link>
          </div>
        </div>
        <div className="office-panel office-wide-panel office-wanda-hint">
          <div><span>Wanda</span><strong>Need help with this workspace?</strong><p>Open Wanda from the lower-right corner. She receives the current page context.</p></div>
          <Link href={`/${locale}/office/chat`}>Open messages</Link>
        </div>
      </section>
    </OfficeLayout>
  );
}
