import "server-only";

import { auth } from "@clerk/nextjs/server";

type OfficeApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

const OFFICE_API_TIMEOUT_MS = 12_000;

export async function getOfficeApi<T>(path: string): Promise<OfficeApiResult<T>> {
  const { getToken } = await auth();
  const apiBaseUrl = process.env.WANG_CORP_API_BASE_URL?.replace(/\/$/, "");
  const token = await getToken();

  if (!apiBaseUrl || !token) {
    return {
      ok: false,
      status: 503,
      message: "The secure workspace service is unavailable."
    };
  }

  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(OFFICE_API_TIMEOUT_MS)
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message:
          response.status === 403
            ? "This section is restricted to authorized management personnel."
            : "The workspace data could not be loaded."
      };
    }

    return { ok: true, data: (await response.json()) as T };
  } catch {
    return {
      ok: false,
      status: 503,
      message: "The secure workspace service did not respond."
    };
  }
}
