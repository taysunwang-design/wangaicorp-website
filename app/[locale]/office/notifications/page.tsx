import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeNotificationsPage() {
  const [approvals, requests] = await Promise.all([
    getOfficeApi<Record<string, unknown>[]>("/office/approvals"),
    getOfficeApi<Record<string, unknown>[]>("/office/requests")
  ]);
  const items: Record<string, unknown>[] = [];
  if (approvals.ok) {
    approvals.data.filter((item) => item.status === "Pending Review" || item.status === "Partner Review").forEach((item) => items.push({
      id: `approval-${item.id}`, item: "Account approval", detail: `${item.name || item.email} — ${item.company}`, status: item.status, received: item.submittedAt
    }));
  }
  if (requests.ok) {
    requests.data.filter((item) => item.status === "New" || item.status === "Clarification Needed").forEach((item) => items.push({
      id: `request-${item.id}`, item: "Business request", detail: item.title, status: item.status, received: item.createdAt
    }));
  }
  const error = !approvals.ok && approvals.status !== 403 ? approvals.message : !requests.ok ? requests.message : null;
  return (
    <OfficeLayout title="Notifications" label="Items Awaiting Attention">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header"><div><h2>Shared attention queue</h2><p className="office-panel-subtitle">New account reviews and operational requests that have not been completed.</p></div><span className="office-count-pill">{items.length} open</span></div>
        {error ? <div className="office-empty-state">{error}</div> : <OfficeRecordList records={items} fields={[
          { key: "item", label: "Type" }, { key: "detail", label: "Item" }, { key: "status", label: "Status" }, { key: "received", label: "Received" }
        ]} emptyTitle="Nothing is waiting" emptyDescription="New approvals and requests will appear here." />}
      </section>
    </OfficeLayout>
  );
}
