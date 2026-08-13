import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeDocumentsPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/documents");
  return <OfficeLayout title="Documents" label="Secure File Center"><section className="office-panel office-wide-panel"><div className="office-panel-header"><div><h2>Cloud documents</h2><p className="office-panel-subtitle">Role-protected files and catalog records shared with the app and Wanda document analysis.</p></div></div>{result.ok ? <OfficeRecordList records={result.data} fields={[
    { key: "fileName", label: "Document" }, { key: "bucketKey", label: "Folder" }, { key: "visibility", label: "Visibility" },
    { key: "uploadStatus", label: "Upload" }, { key: "analysisStatus", label: "AI analysis" }, { key: "createdAt", label: "Uploaded" }
  ]} emptyTitle="No documents yet" emptyDescription="Uploaded catalogs, presentations, drawings, and business files will appear here." /> : <div className="office-empty-state">{result.message}</div>}</section></OfficeLayout>;
}
