import OfficeLayout from "../components/OfficeLayout";
import OfficePreferencesClient from "./OfficePreferencesClient";

export default function OfficeSettingsPage() {
  return (
    <OfficeLayout title="Settings" label="Account Preferences">
      <section className="office-panel office-wide-panel">
        <div className="office-panel-header"><div><h2>Workspace preferences</h2><p className="office-panel-subtitle">Personal display preferences are saved on this browser and do not change company records or another user’s app.</p></div></div>
        <OfficePreferencesClient />
      </section>
      <section className="office-content-grid">
        <div className="office-panel"><div className="office-panel-header"><h2>Security</h2></div><div className="office-empty-state"><strong>Protected company account</strong><p>Authentication is handled by Clerk and workspace access is verified against the Wang Corp backend on every protected session.</p></div></div>
        <div className="office-panel"><div className="office-panel-header"><h2>Shared platform</h2></div><div className="office-empty-state"><strong>One account, one backend</strong><p>The website and app use the same approved role, company scope, messages, documents, Wanda service, and permanent business records.</p></div></div>
      </section>
    </OfficeLayout>
  );
}
