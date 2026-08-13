import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeArchivePage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/logs/archive");
  return (
    <OfficeLayout title="Archive / History" label="Management Record">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header"><div><h2>Permanent action history</h2><p className="office-panel-subtitle">Completed and archived business events retained for authorized management review.</p></div></div>
        {result.ok ? <OfficeRecordList records={result.data} fields={[
          { key: "title", label: "Record" }, { key: "archiveType", label: "Type" },
          { key: "companyName", label: "Company" }, { key: "status", label: "Status" },
          { key: "handledBy", label: "Handled by" }, { key: "result", label: "Result" },
          { key: "createdAt", label: "Date" }
        ]} emptyTitle="Archive is empty" emptyDescription="Completed workflows and retained history will appear here." /> : <div className="office-empty-state">{result.message}</div>}
      </section>
    </OfficeLayout>
  );
}
