import "server-only";

import { auth } from "@clerk/nextjs/server";
import { cache } from "react";

export type OfficeAccount = {
  email: string;
  role: "personnel" | "client" | "supplier" | "trader" | "pending";
  status: "active" | "pending" | "suspended" | "cancelled" | "rejected";
  companyId?: string;
  personnelId?: string;
  permissions: string[];
};

export type WorkspaceAccessResult =
  | { ok: true; account: OfficeAccount }
  | { ok: false; reason: "unauthenticated" | "unavailable" | "forbidden" };

const OFFICE_ACCESS_TIMEOUT_MS = 10_000;

async function verifyWorkspaceAccess(
  allowedRoles: readonly OfficeAccount["role"][]
): Promise<WorkspaceAccessResult> {
  const { isAuthenticated, getToken } = await auth();

  if (!isAuthenticated) {
    return { ok: false, reason: "unauthenticated" };
  }

  const apiBaseUrl = process.env.WANG_CORP_API_BASE_URL?.replace(/\/$/, "");
  const token = await getToken();

  if (!apiBaseUrl || !token) {
    return { ok: false, reason: "unavailable" };
  }

  try {
    const response = await fetch(`${apiBaseUrl}/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(OFFICE_ACCESS_TIMEOUT_MS)
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: "forbidden"
      };
    }

    const account = (await response.json()) as OfficeAccount;

    if (!allowedRoles.includes(account.role) || account.status !== "active") {
      return { ok: false, reason: "forbidden" };
    }

    return { ok: true, account };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export const verifyOfficeAccess = cache(function verifyOfficeAccess() {
  return verifyWorkspaceAccess(["personnel"]);
});

export const verifyClientPortalAccess = cache(function verifyClientPortalAccess() {
  return verifyWorkspaceAccess(["client"]);
});

export const verifyExternalWorkspaceAccess = cache(
  function verifyExternalWorkspaceAccess() {
    return verifyWorkspaceAccess(["client", "supplier", "trader"]);
  }
);

export const verifyApprovedWorkspaceAccess = cache(function verifyApprovedWorkspaceAccess() {
  return verifyWorkspaceAccess(["personnel", "client", "supplier", "trader"]);
});
