import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeCompaniesPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/companies");
  return (
    <OfficeLayout title="Companies" label="Shared Company Database">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header"><div><h2>Company directory</h2><p className="office-panel-subtitle">The same permanent company records used by the app, contacts, documents, and Wanda.</p></div></div>
        {result.ok ? <OfficeRecordList records={result.data} fields={[
          { key: "name", label: "Company" }, { key: "siteName", label: "Site / plant" },
          { key: "type", label: "Type" }, { key: "country", label: "Country" },
          { key: "industry", label: "Industry" }, { key: "verificationStatus", label: "Verification" },
          { key: "website", label: "Website" }
        ]} emptyTitle="No companies yet" emptyDescription="Approved registrations, business cards, and reviewed document findings will grow this directory." /> : <div className="office-empty-state">{result.message}</div>}
      </section>
    </OfficeLayout>
  );
}
