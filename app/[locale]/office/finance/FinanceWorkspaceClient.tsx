"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type {
  FinanceRecord,
  FinanceRecordScope,
  FinanceRecordType,
  FinanceStatus
} from "../../../lib/finance";

type FinanceWorkspaceClientProps = {
  records: FinanceRecord[];
};

type TypeFilter = "all" | FinanceRecordType;
type StatusFilter = "all" | FinanceStatus;
type ScopeFilter = "all" | FinanceRecordScope;

type FinanceFormState = {
  type: "Income" | "Expense";
  date: string;
  project: string;
  company: string;
  category: string;
  description: string;
  originalAmount: string;
  originalCurrency: string;
};

const createInitialForm = (): FinanceFormState => ({
  type: "Expense",
  date: new Date().toISOString().slice(0, 10),
  project: "",
  company: "",
  category: "",
  description: "",
  originalAmount: "",
  originalCurrency: "EUR"
});

const incomingTypes = new Set<FinanceRecordType>(["Income", "Receivable"]);
const actualStatuses = new Set<FinanceStatus>(["Paid", "Approved"]);
const pendingStatuses = new Set<FinanceStatus>(["Pending", "Submitted"]);

function getRmbAmount(record: FinanceRecord) {
  return record.manualAmountRMB ?? record.amountRMB;
}

function formatRmb(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 2
  }).format(value);
}

function formatOriginalAmount(record: FinanceRecord) {
  const currency = record.originalCurrency.toUpperCase() === "RMB"
    ? "CNY"
    : record.originalCurrency.toUpperCase();

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2
    }).format(record.originalAmount);
  } catch {
    return `${record.originalAmount.toLocaleString("en-US")} ${record.originalCurrency}`;
  }
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);

  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric"
      }).format(date);
}

function humanize(value: string) {
  return value.replaceAll("_", " ");
}

async function readApiResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as
    | (T & { message?: string })
    | null;

  if (!response.ok || !payload) {
    throw new Error(payload?.message ?? `Finance request failed (${response.status}).`);
  }

  return payload;
}

export default function FinanceWorkspaceClient({
  records: initialRecords
}: FinanceWorkspaceClientProps) {
  const [records, setRecords] = useState(initialRecords);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("all");
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState<FinanceFormState>(createInitialForm);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const [updatingRecordId, setUpdatingRecordId] = useState<string | null>(null);

  useEffect(() => setRecords(initialRecords), [initialRecords]);

  async function refreshRecords() {
    setIsRefreshing(true);
    setMutationError("");

    try {
      const payload = await readApiResponse<{ records: FinanceRecord[] }>(
        await fetch("/api/office/finance", { cache: "no-store" })
      );
      setRecords(payload.records);
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : "Finance refresh failed.");
    } finally {
      setIsRefreshing(false);
    }
  }

  async function createRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMutationError("");

    try {
      const payload = await readApiResponse<{ record: FinanceRecord }>(
        await fetch("/api/office/finance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            originalAmount: Number(form.originalAmount),
            recordScope: "company",
            visibility: "finance_admin"
          })
        })
      );
      setRecords((current) => [payload.record, ...current]);
      setForm(createInitialForm());
      setShowCreateForm(false);
      setExpandedRecordId(payload.record.id);
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : "Finance record could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateStatus(recordId: string, status: "Approved" | "Rejected" | "Paid") {
    setUpdatingRecordId(recordId);
    setMutationError("");

    try {
      const payload = await readApiResponse<{ record: FinanceRecord }>(
        await fetch(`/api/office/finance/${encodeURIComponent(recordId)}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status })
        })
      );
      setRecords((current) =>
        current.map((record) => record.id === recordId ? payload.record : record)
      );
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : "Finance status could not be updated.");
    } finally {
      setUpdatingRecordId(null);
    }
  }

  const summary = useMemo(() => {
    const included = records.filter((record) => record.status !== "Rejected");
    const incoming = included
      .filter((record) => incomingTypes.has(record.type))
      .reduce((total, record) => total + getRmbAmount(record), 0);
    const outgoing = included
      .filter((record) => !incomingTypes.has(record.type))
      .reduce((total, record) => total + getRmbAmount(record), 0);
    const actualNet = included
      .filter((record) => actualStatuses.has(record.status))
      .reduce(
        (total, record) =>
          total +
          (incomingTypes.has(record.type) ? 1 : -1) * getRmbAmount(record),
        0
      );

    return {
      incoming,
      outgoing,
      actualNet,
      pending: records.filter((record) => pendingStatuses.has(record.status))
        .length
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return [...records]
      .filter((record) => {
        if (typeFilter !== "all" && record.type !== typeFilter) return false;
        if (statusFilter !== "all" && record.status !== statusFilter) return false;
        if (scopeFilter !== "all" && record.recordScope !== scopeFilter) return false;

        if (!normalizedQuery) return true;

        return [
          record.id,
          record.project,
          record.company,
          record.category,
          record.description,
          record.submittedBy
        ].some((value) => value.toLowerCase().includes(normalizedQuery));
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  }, [query, records, scopeFilter, statusFilter, typeFilter]);

  return (
    <>
      <section className="office-finance-summary" aria-label="Finance summary">
        <article className="office-stat-card">
          <span>Recorded incoming</span>
          <strong>{formatRmb(summary.incoming)}</strong>
          <p>Income and receivables, excluding rejected records.</p>
        </article>
        <article className="office-stat-card">
          <span>Recorded outgoing</span>
          <strong>{formatRmb(summary.outgoing)}</strong>
          <p>Expenses and payables, excluding rejected records.</p>
        </article>
        <article className="office-stat-card">
          <span>Approved / paid net</span>
          <strong>{formatRmb(summary.actualNet)}</strong>
          <p>Net position from records already approved or paid.</p>
        </article>
        <article className="office-stat-card">
          <span>Awaiting review</span>
          <strong>{summary.pending}</strong>
          <p>Pending and submitted finance records.</p>
        </article>
      </section>

      <section className="office-panel office-wide-panel office-finance-register">
        <div className="office-panel-header office-finance-register-header">
          <div>
            <h2>Finance Register</h2>
            <p className="office-panel-subtitle">
              Live records shared by the Wang Corp website and mobile app.
            </p>
          </div>
          <div className="office-finance-header-actions">
            <span className="office-finance-security-badge">Admin restricted</span>
            <button
              className="office-finance-secondary-button"
              type="button"
              disabled={isRefreshing || isSaving}
              onClick={() => void refreshRecords()}
            >
              {isRefreshing ? "Synchronizing..." : "Refresh"}
            </button>
            <button
              className="office-finance-primary-button"
              type="button"
              disabled={isSaving}
              onClick={() => {
                setMutationError("");
                setShowCreateForm((current) => !current);
              }}
            >
              {showCreateForm ? "Close form" : "New record"}
            </button>
          </div>
        </div>

        {mutationError && (
          <div className="office-finance-error" role="alert">{mutationError}</div>
        )}

        {showCreateForm && (
          <form className="office-finance-create-form" onSubmit={createRecord}>
            <div className="office-finance-form-heading">
              <div>
                <strong>New Finance record</strong>
                <span>Saved to the same secure backend used by the mobile app.</span>
              </div>
            </div>
            <div className="office-finance-form-grid">
              <label>
                <span>Type</span>
                <select
                  value={form.type}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, type: event.target.value as FinanceFormState["type"] })}
                >
                  <option value="Expense">Expense</option>
                  <option value="Income">Income</option>
                </select>
              </label>
              <label>
                <span>Date</span>
                <input
                  type="date"
                  required
                  value={form.date}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </label>
              <label>
                <span>Currency</span>
                <input
                  required
                  maxLength={3}
                  value={form.originalCurrency}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, originalCurrency: event.target.value.toUpperCase() })}
                />
              </label>
              <label>
                <span>Amount</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={form.originalAmount}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, originalAmount: event.target.value })}
                />
              </label>
              <label>
                <span>Project</span>
                <input
                  required
                  value={form.project}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, project: event.target.value })}
                />
              </label>
              <label>
                <span>Company</span>
                <input
                  required
                  value={form.company}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, company: event.target.value })}
                />
              </label>
              <label>
                <span>Category</span>
                <input
                  required
                  value={form.category}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                />
              </label>
              <label className="office-finance-description-field">
                <span>Description</span>
                <input
                  required
                  value={form.description}
                  disabled={isSaving}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </label>
            </div>
            <div className="office-finance-form-actions">
              <button
                className="office-finance-secondary-button"
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setForm(createInitialForm());
                  setShowCreateForm(false);
                }}
              >
                Cancel
              </button>
              <button className="office-finance-primary-button" type="submit" disabled={isSaving}>
                {isSaving ? "Saving to shared backend..." : "Save record"}
              </button>
            </div>
          </form>
        )}

        <div className="office-finance-filters">
          <label className="office-finance-search">
            <span>Search records</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Project, company, category, description, ID..."
            />
          </label>

          <label>
            <span>Type</span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
            >
              <option value="all">All types</option>
              <option value="Income">Income</option>
              <option value="Expense">Expense</option>
              <option value="Receivable">Receivable</option>
              <option value="Payable">Payable</option>
            </select>
          </label>

          <label>
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
            >
              <option value="all">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="Submitted">Submitted</option>
              <option value="Approved">Approved</option>
              <option value="Paid">Paid</option>
              <option value="Rejected">Rejected</option>
            </select>
          </label>

          <label>
            <span>Scope</span>
            <select
              value={scopeFilter}
              onChange={(event) => setScopeFilter(event.target.value as ScopeFilter)}
            >
              <option value="all">All scopes</option>
              <option value="company">Company</option>
              <option value="personnel">Personnel</option>
              <option value="private">Private</option>
            </select>
          </label>
        </div>

        <div className="office-finance-result-line" aria-live="polite">
          <span>
            Showing {filteredRecords.length} of {records.length} records
          </span>
          {(query || typeFilter !== "all" || statusFilter !== "all" || scopeFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTypeFilter("all");
                setStatusFilter("all");
                setScopeFilter("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        {filteredRecords.length === 0 ? (
          <div className="office-empty-state">
            {records.length === 0
              ? "No finance records have been stored yet."
              : "No finance records match the current filters."}
          </div>
        ) : (
          <div className="office-finance-table" role="table" aria-label="Finance records">
            <div className="office-finance-table-head" role="row">
              <span role="columnheader">Record</span>
              <span role="columnheader">Project / Company</span>
              <span role="columnheader">Amount</span>
              <span role="columnheader">Status</span>
              <span role="columnheader" aria-label="Record actions" />
            </div>

            {filteredRecords.map((record) => {
              const isExpanded = expandedRecordId === record.id;

              return (
                <article className="office-finance-record" key={record.id} role="row">
                  <div className="office-finance-record-grid">
                    <div className="office-finance-record-primary" role="cell">
                      <span>{formatDate(record.date)}</span>
                      <strong>{record.type}</strong>
                      <small>{record.id}</small>
                    </div>
                    <div className="office-finance-record-context" role="cell">
                      <strong>{record.project || "Unassigned project"}</strong>
                      <span>{record.company || "Unassigned company"}</span>
                      <small>{record.category}</small>
                    </div>
                    <div className="office-finance-record-amount" role="cell">
                      <strong>{formatOriginalAmount(record)}</strong>
                      <span>{formatRmb(getRmbAmount(record))}</span>
                    </div>
                    <div role="cell">
                      <span
                        className={`office-finance-status office-finance-status-${record.status.toLowerCase()}`}
                      >
                        {record.status}
                      </span>
                    </div>
                    <button
                      className="office-finance-expand"
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={`finance-detail-${record.id}`}
                      onClick={() =>
                        setExpandedRecordId(isExpanded ? null : record.id)
                      }
                    >
                      {isExpanded ? "Close" : "Details"}
                    </button>
                  </div>

                  {isExpanded && (
                    <div
                      className="office-finance-record-detail"
                      id={`finance-detail-${record.id}`}
                    >
                      <div>
                        <span>Description</span>
                        <strong>{record.description || "No description"}</strong>
                      </div>
                      <div>
                        <span>Scope</span>
                        <strong>{humanize(record.recordScope)}</strong>
                      </div>
                      <div>
                        <span>Visibility</span>
                        <strong>{humanize(record.visibility)}</strong>
                      </div>
                      <div>
                        <span>Submitted by</span>
                        <strong>{record.submittedBy}</strong>
                      </div>
                      <div>
                        <span>Exchange rate</span>
                        <strong>
                          1 {record.originalCurrency} = {record.manualExchangeRateToRMB ?? record.exchangeRateToRMB} CNY
                        </strong>
                      </div>
                      <div>
                        <span>Rate date / source</span>
                        <strong>
                          {formatDate(record.exchangeRateDate)} · {record.exchangeRateSource}
                        </strong>
                      </div>
                      {record.bankStatementReference && (
                        <div>
                          <span>Bank reference</span>
                          <strong>{record.bankStatementReference}</strong>
                        </div>
                      )}
                      {record.receiptFile && (
                        <div>
                          <span>Receipt</span>
                          <strong>{record.receiptFile}</strong>
                        </div>
                      )}
                      <div className="office-finance-status-actions">
                        <span>Record status</span>
                        <div>
                          {record.status !== "Approved" && record.status !== "Paid" && (
                            <button
                              type="button"
                              disabled={updatingRecordId === record.id}
                              onClick={() => void updateStatus(record.id, "Approved")}
                            >
                              Approve
                            </button>
                          )}
                          {record.status !== "Paid" && (
                            <button
                              type="button"
                              disabled={updatingRecordId === record.id}
                              onClick={() => void updateStatus(record.id, "Paid")}
                            >
                              Mark paid
                            </button>
                          )}
                          {record.status !== "Rejected" && record.status !== "Paid" && (
                            <button
                              className="is-danger"
                              type="button"
                              disabled={updatingRecordId === record.id}
                              onClick={() => void updateStatus(record.id, "Rejected")}
                            >
                              Reject
                            </button>
                          )}
                          {updatingRecordId === record.id && <small>Synchronizing...</small>}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
