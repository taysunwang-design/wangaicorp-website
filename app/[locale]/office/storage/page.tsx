import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";

export default async function OfficeStoragePage() {
  const documents = await getOfficeApi<Record<string, unknown>[]>("/documents");
  const ready = documents.ok ? documents.data.filter((item) => item.uploadStatus === "ready").length : 0;
  const pending = documents.ok ? documents.data.filter((item) => item.uploadStatus === "pending").length : 0;
  return (
    <OfficeLayout title="Storage / Cloud Plan" label="Management">
      <section className="office-summary-grid">
        <div className="office-stat-card"><span>Stored documents</span><strong>{documents.ok ? documents.data.length : "—"}</strong><p>Records visible to this authorized account.</p></div>
        <div className="office-stat-card"><span>Ready</span><strong>{ready}</strong><p>Completed file uploads.</p></div>
        <div className="office-stat-card"><span>Pending</span><strong>{pending}</strong><p>Uploads waiting for completion.</p></div>
      </section>
      <section className="office-panel office-wide-panel"><div className="office-panel-header"><div><h2>Cloud storage status</h2><p className="office-panel-subtitle">Files use the same protected backend and role-based visibility rules as the app.</p></div></div><div className="office-empty-state">{documents.ok ? "Storage is connected. Detailed quota and cost reporting will appear here when the production storage provider exposes those metrics." : documents.message}</div></section>
    </OfficeLayout>
  );
}
