import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeRFQsPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/office/rfqs");
  return <OfficeLayout title="RFQs" label="Quotation Workflow"><section className="office-panel office-wide-panel"><div className="office-panel-header"><div><h2>RFQ database</h2><p className="office-panel-subtitle">Live quotation requests and supplier coordination records from the shared backend.</p></div></div>{result.ok ? <OfficeRecordList records={result.data} fields={[
    { key: "title", label: "RFQ" }, { key: "client", label: "Client" }, { key: "supplier", label: "Supplier" },
    { key: "status", label: "Status" }, { key: "nextStep", label: "Next step" }, { key: "updatedAt", label: "Updated" }
  ]} emptyTitle="No RFQs yet" emptyDescription="RFQs created from requests and projects will appear here." /> : <div className="office-empty-state">{result.message}</div>}</section></OfficeLayout>;
}
