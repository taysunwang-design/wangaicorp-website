import OfficeLayout from "../components/OfficeLayout";
import { getFinanceRecords } from "../../../lib/finance";
import FinanceWorkspaceClient from "./FinanceWorkspaceClient";

export default async function OfficeFinancePage() {
  const result = await getFinanceRecords();

  return (
    <OfficeLayout title="Finance" label="Financial Records">
      {result.ok ? (
        <FinanceWorkspaceClient records={result.records} />
      ) : (
        <section className="office-panel office-wide-panel">
          <div className="office-panel-header">
            <div>
              <h2>Finance Center</h2>
              <p className="office-panel-subtitle">
                Sensitive financial records remain closed until both identity
                and Finance authorization are verified.
              </p>
            </div>
          </div>
          <div
            className={`office-finance-access-state ${
              result.reason === "forbidden" ? "is-restricted" : ""
            }`}
          >
            <strong>
              {result.reason === "forbidden"
                ? "Finance access restricted"
                : "Finance service unavailable"}
            </strong>
            <p>{result.message}</p>
          </div>
        </section>
      )}
    </OfficeLayout>
  );
}
