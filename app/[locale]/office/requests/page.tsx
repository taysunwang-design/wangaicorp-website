import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeRequestsPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/office/requests");

  return (
    <OfficeLayout title="Requests" label="Incoming Business Work">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header">
          <div>
            <h2>Request review</h2>
            <p className="office-panel-subtitle">Requests created from company mail and approved personnel workflows.</p>
          </div>
        </div>
        {result.ok ? (
          <OfficeRecordList
            records={result.data}
            fields={[
              { key: "title", label: "Request" },
              { key: "company", label: "Company" },
              { key: "status", label: "Status" },
              { key: "priority", label: "Priority" },
              { key: "createdAt", label: "Received" },
              { key: "summary", label: "Summary" }
            ]}
            emptyTitle="No requests yet"
            emptyDescription="Requests created from mail or personnel actions will appear here."
          />
        ) : <div className="office-empty-state">{result.message}</div>}
      </section>
    </OfficeLayout>
  );
}
