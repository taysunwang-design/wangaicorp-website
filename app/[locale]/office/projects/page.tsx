import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeProjectsPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/projects");
  return <OfficeLayout title="Projects" label="Shared Project Workspace"><section className="office-panel office-wide-panel"><div className="office-panel-header"><div><h2>Projects</h2><p className="office-panel-subtitle">Permanent project records linking requests, RFQs, documents, companies, and timelines.</p></div></div>{result.ok ? <OfficeRecordList records={result.data} fields={[
    { key: "title", label: "Project" }, { key: "status", label: "Status" }, { key: "stage", label: "Stage" },
    { key: "clientCompanyId", label: "Client" }, { key: "ownerUserId", label: "Owner" }, { key: "updatedAt", label: "Updated" }
  ]} emptyTitle="No projects yet" emptyDescription="Real projects created by personnel will appear here." /> : <div className="office-empty-state">{result.message}</div>}</section></OfficeLayout>;
}
