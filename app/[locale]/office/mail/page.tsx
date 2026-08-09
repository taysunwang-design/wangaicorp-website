import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import Link from "next/link";
import OfficeLayout from "../components/OfficeLayout";
import { verifyOfficeAccess } from "../../../lib/office-auth";
import {
  getZohoMailboxConnectionState,
  getZohoMailFolder,
  isZohoMailFolderKey,
  ZOHO_COMPANY_MAILBOX,
  type ZohoMailFolderKey,
  type ZohoMailboxKind
} from "../../../lib/zoho-mail";
import MailWorkspaceClient from "./MailWorkspaceClient";

type OfficeMailPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const MAILBOX_MISMATCH_COOKIE = "wang_zoho_mailbox_mismatch";

function decodeMailboxMismatch(value: string | undefined) {
  if (!value) {
    return { availableAddresses: [] as string[], expectedEmail: "" };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8")
    ) as unknown;

    if (Array.isArray(parsed)) {
      return {
        availableAddresses: parsed.filter(
          (address): address is string => typeof address === "string"
        ),
        expectedEmail: ""
      };
    }

    if (parsed && typeof parsed === "object") {
      const mismatch = parsed as {
        availableAddresses?: unknown;
        expectedEmail?: unknown;
      };

      return {
        availableAddresses: Array.isArray(mismatch.availableAddresses)
          ? mismatch.availableAddresses.filter(
              (address): address is string => typeof address === "string"
            )
          : [],
        expectedEmail:
          typeof mismatch.expectedEmail === "string"
            ? mismatch.expectedEmail
            : ""
      };
    }

    return { availableAddresses: [], expectedEmail: "" };
  } catch {
    return { availableAddresses: [], expectedEmail: "" };
  }
}

export default async function OfficeMailPage({
  params,
  searchParams
}: OfficeMailPageProps) {
  const [{ locale }, query, access, session, cookieStore] = await Promise.all([
    params,
    searchParams,
    verifyOfficeAccess(),
    auth(),
    cookies()
  ]);
  const approvedEmail = access.ok ? access.account.email.toLowerCase() : "";
  const requestedMailbox =
    typeof query.mailbox === "string" ? query.mailbox : undefined;
  const requestedFolderValue =
    typeof query.folder === "string" ? query.folder.toLowerCase() : "inbox";
  const requestedFolder: ZohoMailFolderKey = isZohoMailFolderKey(
    requestedFolderValue
  )
    ? requestedFolderValue
    : "inbox";
  const selectedMailboxKind: ZohoMailboxKind =
    requestedMailbox?.trim().toLowerCase() === ZOHO_COMPANY_MAILBOX
      ? "company"
      : "personal";
  const selectedMailboxAddress =
    selectedMailboxKind === "company"
      ? ZOHO_COMPANY_MAILBOX
      : approvedEmail;
  const [inbox, connectionState] =
    access.ok && session.userId
      ? await Promise.all([
          getZohoMailFolder(
            session.userId,
            access.account.email,
            requestedMailbox,
            requestedFolder
          ),
          getZohoMailboxConnectionState(
            session.userId,
            access.account.email
          )
        ])
      : [
          {
            status: "error" as const,
            message: "Secure mail access is unavailable."
          },
          { personalConnected: false, companyConnected: false }
        ];
  const errorCode =
    typeof query.error === "string" ? query.error : undefined;
  const mailboxMismatch = decodeMailboxMismatch(
    cookieStore.get(MAILBOX_MISMATCH_COOKIE)?.value
  );
  const expectedMismatchEmail =
    mailboxMismatch.expectedEmail || selectedMailboxAddress;
  const notice =
    query.connected === "personal"
      ? "Your Personal mailbox is connected securely."
      : query.connected === "company"
        ? "The Company mailbox is connected securely."
        : query.disconnected === "personal"
          ? "Your Personal mailbox was disconnected from this Office account."
          : query.disconnected === "company"
            ? "The Company mailbox was disconnected from this Office account."
        : null;
  const oauthError =
    errorCode === "mailbox-mismatch"
      ? mailboxMismatch.availableAddresses.length > 0
        ? `Zoho authorized ${mailboxMismatch.availableAddresses.join(
            ", "
          )}, but this connection requires ${expectedMismatchEmail}. Sign out of Zoho in the browser, then connect the matching mailbox.`
        : `Zoho did not return a mailbox matching ${expectedMismatchEmail}. Confirm that this address has a Zoho Mail mailbox, then reconnect.`
      : errorCode === "access-denied"
        ? "Zoho Mail access was not approved. No mailbox data was connected."
        : errorCode
          ? "Zoho Mail could not be connected. Please try again."
          : null;

  return (
    <OfficeLayout title="Mail Center" label="Office Mail">
      <section className="office-content-grid">
        <div className="office-panel office-wide-panel">
          <nav className="office-mail-tabs" aria-label="Mailboxes">
            <Link
              prefetch={false}
              className={`office-mailbox-tab${
                selectedMailboxKind === "personal" ? " is-active" : ""
              }`}
              href={`/${locale}/office/mail?mailbox=${encodeURIComponent(
                approvedEmail
              )}&folder=inbox`}
            >
              <strong>Personal mailbox</strong>
              <small>{approvedEmail}</small>
              <span className="office-mailbox-tab-status">
                {connectionState.personalConnected
                  ? "Connected"
                  : "Connect required"}
              </span>
            </Link>
            <Link
              prefetch={false}
              className={`office-mailbox-tab${
                selectedMailboxKind === "company" ? " is-active" : ""
              }`}
              href={`/${locale}/office/mail?mailbox=${encodeURIComponent(
                ZOHO_COMPANY_MAILBOX
              )}&folder=inbox`}
            >
              <strong>Company mailbox</strong>
              <small>{ZOHO_COMPANY_MAILBOX}</small>
              <span className="office-mailbox-tab-status">
                {connectionState.companyConnected
                  ? "Connected"
                  : "Connect required"}
              </span>
            </Link>
          </nav>

          {inbox.status === "connected" ? null : (
            <div className="office-panel-header office-mail-header">
              <div>
                <h2>Mail</h2>
                <p className="office-panel-subtitle">
                  Read company mail without leaving Wang Corp Office.
                </p>
              </div>
              {inbox.status === "disconnected" ? (
              <a
                href={`/api/office/mail/zoho/connect?locale=${locale}&mailbox=${selectedMailboxKind}`}
              >
                Connect {selectedMailboxKind === "company" ? "Company" : "Personal"} mailbox
              </a>
              ) : null}
            </div>
          )}

          {notice ? <div className="office-mail-notice">{notice}</div> : null}
          {oauthError ? (
            <div className="office-mail-error">{oauthError}</div>
          ) : null}

          {inbox.status === "not_configured" ? (
            <div className="office-empty-state">
              Secure Zoho Mail setup is not configured on this environment yet.
            </div>
          ) : inbox.status === "disconnected" ? (
            <div className="office-empty-state">
              Connect {selectedMailboxAddress} once. Its Zoho password is never
              shared with or stored by Wang Corp Office, and this connection
              remains separate from the other mailbox.
            </div>
          ) : inbox.status === "error" ? (
            <div className="office-mail-error">{inbox.message}</div>
          ) : (
            <MailWorkspaceClient
              key={inbox.emailAddress}
              locale={locale}
              mailbox={inbox.emailAddress}
              mailboxKind={selectedMailboxKind}
              initialFolder={inbox.activeFolder}
              initialFolders={inbox.folders}
              initialMessages={inbox.messages}
            />
          )}
        </div>

        <div className="office-panel">
          <div className="office-panel-header">
            <h2>Mail Tools</h2>
          </div>

          <div className="office-empty-state">
            Reading and organization are enabled across the standard mail
            folders. W.A.N.D.A. can stage selected correspondence for assisted
            review; compose, reply, attachments, and AI drafting remain disabled.
          </div>
        </div>

        <div className="office-panel">
          <div className="office-panel-header">
            <h2>Connection Security</h2>
          </div>

          <div className="office-profile">
            <p>
              <strong>Access:</strong> Personnel account only
            </p>
            <p>
              <strong>Permission:</strong> Read and organize mail
            </p>
            <p>
              <strong>Credentials:</strong> Encrypted server-side OAuth tokens
            </p>
          </div>
        </div>
      </section>
    </OfficeLayout>
  );
}
