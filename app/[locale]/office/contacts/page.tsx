import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeContactsPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/contacts");
  return <OfficeLayout title="Contacts" label="Shared Contact Database"><section className="office-panel office-wide-panel"><div className="office-panel-header"><div><h2>Company contacts</h2><p className="office-panel-subtitle">Live contact records shared with the app and company directory.</p></div></div>{result.ok ? <OfficeRecordList records={result.data} fields={[
    { key: "name", label: "Contact" }, { key: "companyName", label: "Company" }, { key: "role", label: "Role" },
    { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "status", label: "Status" }
  ]} emptyTitle="No contacts yet" emptyDescription="Scanned business cards and approved company contacts will appear here." /> : <div className="office-empty-state">{result.message}</div>}</section></OfficeLayout>;
}
