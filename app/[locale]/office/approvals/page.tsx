import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeApprovalsPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/office/approvals");
  const pending = result.ok
    ? result.data.filter((record) => record.status === "Pending Review" || record.status === "Partner Review")
    : [];

  return (
    <OfficeLayout title="Account Approvals" label="Management">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header">
          <div>
            <h2>Registration review</h2>
            <p className="office-panel-subtitle">Verify company identity, requested role, and invitation status before granting access.</p>
          </div>
          {result.ok && <span className="office-count-pill">{pending.length} pending</span>}
        </div>
        {result.ok ? (
          <OfficeRecordList
            records={result.data}
            fields={[
              { key: "name", label: "Applicant" },
              { key: "company", label: "Company" },
              { key: "email", label: "Company email" },
              { key: "requestedAccess", label: "Requested access" },
              { key: "status", label: "Review status" },
              { key: "invitationStatus", label: "Invitation" },
              { key: "submittedAt", label: "Submitted" }
            ]}
            emptyTitle="No account requests"
            emptyDescription="New registrations will appear here for management review."
          />
        ) : <div className="office-empty-state">{result.message}</div>}
      </section>
    </OfficeLayout>
  );
}
