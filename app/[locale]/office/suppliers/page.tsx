import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeSuppliersPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/companies");
  const records = result.ok
    ? result.data.filter((record) => String(record.type || record.relationship || "").toLowerCase().includes("supplier"))
    : [];
  return (
    <OfficeLayout title="Suppliers" label="Supplier Database">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header"><div><h2>Supplier capabilities</h2><p className="office-panel-subtitle">Verified and research-stage supplier records from the shared company database.</p></div></div>
        {result.ok ? <OfficeRecordList records={records} fields={[
          { key: "name", label: "Supplier" }, { key: "siteName", label: "Plant / office" },
          { key: "country", label: "Country" }, { key: "industry", label: "Industry" },
          { key: "status", label: "Status" }, { key: "verificationStatus", label: "Verification" }
        ]} emptyTitle="No suppliers yet" emptyDescription="Approved supplier registrations and reviewed company documents will appear here." /> : <div className="office-empty-state">{result.message}</div>}
      </section>
    </OfficeLayout>
  );
}
