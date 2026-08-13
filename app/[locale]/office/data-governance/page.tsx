import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeDataGovernancePage() {
  const [retention, deletions, exports] = await Promise.all([
    getOfficeApi<Record<string, unknown>[]>("/office/data-governance/retention"),
    getOfficeApi<Record<string, unknown>[]>("/office/data-governance/deletion-requests"),
    getOfficeApi<Record<string, unknown>[]>("/office/data-governance/exports")
  ]);
  const accessError = !retention.ok ? retention.message : !deletions.ok ? deletions.message : !exports.ok ? exports.message : null;
  return (
    <OfficeLayout title="Data Governance" label="Management">
      {accessError ? <section className="office-panel office-wide-panel"><div className="office-empty-state">{accessError}</div></section> : (
        <section className="office-content-grid">
          <div className="office-panel"><div className="office-panel-header"><h2>Retention policies</h2></div><OfficeRecordList records={retention.ok ? retention.data : []} fields={[
            { key: "recordType", label: "Record type" }, { key: "retentionDays", label: "Retention days" },
            { key: "disposition", label: "Disposition" }, { key: "legalHold", label: "Legal hold" }
          ]} emptyTitle="No retention policies" emptyDescription="No retention policy records are configured." /></div>
          <div className="office-panel"><div className="office-panel-header"><h2>Deletion requests</h2></div><OfficeRecordList records={deletions.ok ? deletions.data : []} fields={[
            { key: "targetType", label: "Target" }, { key: "targetId", label: "Record" },
            { key: "status", label: "Status" }, { key: "reason", label: "Reason" }
          ]} emptyTitle="No deletion requests" emptyDescription="Controlled deletion requests will appear here." /></div>
          <div className="office-panel office-wide-panel"><div className="office-panel-header"><h2>Data exports</h2></div><OfficeRecordList records={exports.ok ? exports.data : []} fields={[
            { key: "id", label: "Export" }, { key: "status", label: "Status" }, { key: "createdAt", label: "Created" }
          ]} emptyTitle="No exports" emptyDescription="Management data exports will appear here." /></div>
        </section>
      )}
    </OfficeLayout>
  );
}
