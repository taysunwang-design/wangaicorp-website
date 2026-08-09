import "server-only";

import { auth } from "@clerk/nextjs/server";
import { verifyOfficeAccess } from "./office-auth";

export type FinanceRecordType =
  | "Income"
  | "Expense"
  | "Receivable"
  | "Payable";

export type FinanceStatus =
  | "Paid"
  | "Pending"
  | "Submitted"
  | "Approved"
  | "Rejected";

export type FinanceRecordScope = "company" | "personnel" | "private";

export type FinanceVisibility =
  | "owner_private"
  | "finance_admin"
  | "personnel_self";

export type FinanceRecord = {
  id: string;
  projectId?: string;
  type: FinanceRecordType;
  date: string;
  project: string;
  company: string;
  recordScope: FinanceRecordScope;
  visibility: FinanceVisibility;
  personId?: string;
  sourceRequestId?: string;
  sourceRFQId?: string;
  sourceThreadId?: string;
  category: string;
  description: string;
  originalAmount: number;
  originalCurrency: string;
  exchangeRateToRMB: number;
  amountRMB: number;
  exchangeRateDate: string;
  exchangeRateSource: string;
  manualExchangeRateToRMB?: number;
  manualAmountRMB?: number;
  manualRateReason?: string;
  bankStatementReference?: string;
  status: FinanceStatus;
  submittedBy: string;
  receiptFile?: string;
};

export type FinanceRecordsResult =
  | { ok: true; records: FinanceRecord[] }
  | {
      ok: false;
      reason: "forbidden" | "unavailable";
      message: string;
    };

const FINANCE_TIMEOUT_MS = 10_000;

function getBackendMessage(payload: unknown) {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return null;
}

export async function getFinanceRecords(): Promise<FinanceRecordsResult> {
  const access = await verifyOfficeAccess();

  if (!access.ok) {
    return {
      ok: false,
      reason: "unavailable",
      message: "Secure Office access could not be verified."
    };
  }

  if (!access.account.permissions.includes("account_admin")) {
    return {
      ok: false,
      reason: "forbidden",
      message: "Finance records are restricted to Wang Corp account administrators."
    };
  }

  const apiBaseUrl = process.env.WANG_CORP_API_BASE_URL?.replace(/\/$/, "");
  const { getToken } = await auth();
  const token = await getToken();

  if (!apiBaseUrl || !token) {
    return {
      ok: false,
      reason: "unavailable",
      message: "The Finance service is not configured for this website."
    };
  }

  try {
    const response = await fetch(`${apiBaseUrl}/office/finance`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(FINANCE_TIMEOUT_MS)
    });
    const payload = (await response.json().catch(() => null)) as
      | { records?: unknown }
      | null;

    if (!response.ok) {
      return {
        ok: false,
        reason: response.status === 403 ? "forbidden" : "unavailable",
        message:
          getBackendMessage(payload) ??
          `The Finance service returned HTTP ${response.status}.`
      };
    }

    if (!payload || !Array.isArray(payload.records)) {
      return {
        ok: false,
        reason: "unavailable",
        message: "The Finance service returned an invalid response."
      };
    }

    return { ok: true, records: payload.records as FinanceRecord[] };
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      message: "The Finance service is temporarily unavailable."
    };
  }
}
