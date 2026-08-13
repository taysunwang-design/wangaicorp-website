import { getOfficeApi } from "../../../lib/office-api";
import OfficeLayout from "../components/OfficeLayout";
import OfficeRecordList from "../components/OfficeRecordList";

export default async function OfficeVerificationPage() {
  const result = await getOfficeApi<Record<string, unknown>[]>("/companies");
  const review = result.ok
    ? result.data.filter((record) => record.verificationStatus !== "verified")
    : [];
  return (
    <OfficeLayout title="Verification" label="Supplier Review">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header"><div><h2>Records requiring verification</h2><p className="office-panel-subtitle">Research leads and unverified companies remain clearly separated from trusted directory records.</p></div></div>
        {result.ok ? <OfficeRecordList records={review} fields={[
          { key: "name", label: "Company" }, { key: "country", label: "Country" },
          { key: "sourceType", label: "Source" }, { key: "verificationStatus", label: "Verification" },
          { key: "sourceCheckedAt", label: "Last checked" }
        ]} emptyTitle="Verification queue is clear" emptyDescription="Unverified company records will appear here." /> : <div className="office-empty-state">{result.message}</div>}
      </section>
    </OfficeLayout>
  );
}
