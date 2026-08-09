import OfficeLayout from "../components/OfficeLayout";

export default function OfficeMailLoading() {
  return (
    <OfficeLayout title="Mail Center" label="Office Mail">
      <section className="office-content-grid" aria-busy="true">
        <div className="office-panel office-wide-panel">
          <div className="office-panel-header">
            <div>
              <h2>Opening message</h2>
              <p className="office-panel-subtitle">
                Loading the selected email securely from Zoho Mail…
              </p>
            </div>
          </div>

          <div className="office-empty-state" role="status">
            Loading message…
          </div>
        </div>
      </section>
    </OfficeLayout>
  );
}
