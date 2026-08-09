import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  randomBytes
} from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";

const ZOHO_MAIL_METADATA_KEYS = {
  personal: "zohoMail",
  company: "zohoCompanyMail"
} as const;
export const ZOHO_COMPANY_MAILBOX = "info@wangaicorp.com";
const TOKEN_EXPIRY_SAFETY_MS = 60_000;
const ZOHO_REQUEST_TIMEOUT_MS = 12_000;

export type ZohoMailboxKind = keyof typeof ZOHO_MAIL_METADATA_KEYS;

type ZohoTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

type ZohoAccount = {
  accountId?: string;
  primaryEmailAddress?: string;
  mailboxAddress?: string;
  incomingUserName?: string;
  emailAddress?: Array<{
    isAlias?: boolean;
    isPrimary?: boolean;
    isConfirmed?: boolean;
    mailId?: string;
  }>;
  type?: string;
};

type ZohoFolder = {
  folderId?: string;
  folderName?: string;
  folderType?: string;
  path?: string;
  unreadCount?: number | string;
  messageCount?: number | string;
};

type ZohoMessage = {
  messageId?: string;
  subject?: string;
  sender?: string;
  fromAddress?: string;
  summary?: string;
  receivedTime?: string;
  sentDateInGMT?: string;
  status?: string;
  hasAttachment?: string;
  toAddress?: string;
  folderId?: string;
};

type ZohoApiList<T> = {
  data?: T[];
  status?: {
    code?: number;
    description?: string;
  };
};

type ZohoApiItem<T> = {
  data?: T;
  status?: {
    code?: number;
    description?: string;
  };
};

type ZohoMessageContent = {
  messageId?: string;
  content?: string;
  blockContent?: string;
};

export type ZohoMailConnection = {
  version: 1;
  accountId: string;
  emailAddress: string;
  accountsServer: string;
  mailApiBaseUrl: string;
  encryptedRefreshToken: string;
  encryptedAccessToken: string;
  accessTokenExpiresAt: number;
  connectedAt: string;
  mailboxes?: ZohoConnectedMailbox[];
};

export type ZohoConnectedMailbox = {
  accountId: string;
  emailAddress: string;
  filterByRecipient: boolean;
};

export type ZohoInboxMessage = {
  id: string;
  folderId: string;
  subject: string;
  sender: string;
  fromAddress: string;
  toAddress: string;
  preview: string;
  receivedAt: string | null;
  isRead: boolean;
  hasAttachment: boolean;
};

export const ZOHO_MAIL_FOLDER_KEYS = [
  "inbox",
  "sent",
  "drafts",
  "outbox",
  "spam",
  "trash"
] as const;

export type ZohoMailFolderKey = (typeof ZOHO_MAIL_FOLDER_KEYS)[number];

export type ZohoMailFolderSummary = {
  key: ZohoMailFolderKey;
  id: string;
  name: string;
  unreadCount: number | null;
  messageCount: number | null;
};

export type ZohoInboxResult =
  | { status: "not_configured" }
  | { status: "disconnected" }
  | {
      status: "connected";
      emailAddress: string;
      mailboxes: string[];
      activeFolder: ZohoMailFolderSummary;
      folders: ZohoMailFolderSummary[];
      messages: ZohoInboxMessage[];
    }
  | {
      status: "error";
      emailAddress?: string;
      message: string;
    };

export type ZohoMessageContentResult =
  | {
      status: "connected";
      messageId: string;
      content: string;
    }
  | {
      status: "error";
      message: string;
    };

export const ZOHO_MAIL_ACTIONS = [
  "mark_read",
  "mark_unread",
  "archive",
  "trash"
] as const;

export type ZohoMailAction = (typeof ZOHO_MAIL_ACTIONS)[number];

export type ZohoMailActionResult =
  | { status: "updated" }
  | { status: "error"; message: string };

export type ZohoOAuthConfig = {
  clientId: string;
  clientSecret: string;
  accountsBaseUrl: string;
  redirectUri: string;
};

export class ZohoMailboxMismatchError extends Error {
  readonly availableAddresses: string[];

  constructor(availableAddresses: string[]) {
    super(
      "The connected Zoho mailbox does not match your approved Wang Corp personnel email."
    );
    this.name = "ZohoMailboxMismatchError";
    this.availableAddresses = availableAddresses;
  }
}

export function isZohoMailboxKind(value: unknown): value is ZohoMailboxKind {
  return value === "personal" || value === "company";
}

export function isZohoMailFolderKey(
  value: unknown
): value is ZohoMailFolderKey {
  return ZOHO_MAIL_FOLDER_KEYS.includes(value as ZohoMailFolderKey);
}

export function isZohoMailAction(value: unknown): value is ZohoMailAction {
  return ZOHO_MAIL_ACTIONS.includes(value as ZohoMailAction);
}

const ZOHO_DATA_CENTERS: Record<
  string,
  { accounts: string; mail: string }
> = {
  com: {
    accounts: "https://accounts.zoho.com",
    mail: "https://mail.zoho.com"
  },
  eu: {
    accounts: "https://accounts.zoho.eu",
    mail: "https://mail.zoho.eu"
  },
  in: {
    accounts: "https://accounts.zoho.in",
    mail: "https://mail.zoho.in"
  },
  au: {
    accounts: "https://accounts.zoho.com.au",
    mail: "https://mail.zoho.com.au"
  },
  jp: {
    accounts: "https://accounts.zoho.jp",
    mail: "https://mail.zoho.jp"
  },
  ca: {
    accounts: "https://accounts.zohocloud.ca",
    mail: "https://mail.zohocloud.ca"
  },
  cn: {
    accounts: "https://accounts.zoho.com.cn",
    mail: "https://mail.zoho.com.cn"
  },
  ae: {
    accounts: "https://accounts.zoho.ae",
    mail: "https://mail.zoho.ae"
  },
  sa: {
    accounts: "https://accounts.zoho.sa",
    mail: "https://mail.zoho.sa"
  }
};

export function getZohoOAuthConfig(): ZohoOAuthConfig | null {
  const clientId = process.env.ZOHO_CLIENT_ID;
  const clientSecret = process.env.ZOHO_CLIENT_SECRET;
  const redirectUri = process.env.ZOHO_MAIL_REDIRECT_URI;
  const configuredAccountsBaseUrl =
    process.env.ZOHO_ACCOUNTS_BASE_URL || ZOHO_DATA_CENTERS.com.accounts;

  if (!clientId || !clientSecret || !redirectUri) {
    return null;
  }

  const accountsBaseUrl = sanitizeAccountsServer(configuredAccountsBaseUrl);

  if (!accountsBaseUrl) {
    return null;
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    accountsBaseUrl
  };
}

function getEncryptionKey() {
  const encodedKey = process.env.ZOHO_MAIL_TOKEN_ENCRYPTION_KEY;

  if (!encodedKey) {
    throw new Error("Zoho Mail token encryption is not configured.");
  }

  const key = Buffer.from(encodedKey, "base64");

  if (key.length !== 32) {
    throw new Error("Zoho Mail token encryption key is invalid.");
  }

  return key;
}

function encryptToken(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final()
  ]);
  const tag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url")
  ].join(".");
}

function decryptToken(value: string) {
  const [version, ivValue, tagValue, ciphertextValue] = value.split(".");

  if (
    version !== "v1" ||
    !ivValue ||
    !tagValue ||
    !ciphertextValue
  ) {
    throw new Error("Stored Zoho Mail token is invalid.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivValue, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextValue, "base64url")),
    decipher.final()
  ]).toString("utf8");
}

export function sanitizeAccountsServer(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    const allowed = Object.values(ZOHO_DATA_CENTERS).some(
      (dataCenter) => new URL(dataCenter.accounts).hostname === url.hostname
    );

    if (url.protocol !== "https:" || !allowed) {
      return null;
    }

    return `${url.protocol}//${url.hostname}`;
  } catch {
    return null;
  }
}

export function resolveZohoDataCenter(
  location: string | null,
  accountsServer: string | null
) {
  const normalizedLocation = location?.toLowerCase();

  if (normalizedLocation && ZOHO_DATA_CENTERS[normalizedLocation]) {
    return ZOHO_DATA_CENTERS[normalizedLocation];
  }

  const sanitizedAccountsServer = sanitizeAccountsServer(accountsServer);
  const match = Object.values(ZOHO_DATA_CENTERS).find(
    (dataCenter) => dataCenter.accounts === sanitizedAccountsServer
  );

  return match || null;
}

function isZohoMailConnection(value: unknown): value is ZohoMailConnection {
  if (!value || typeof value !== "object") {
    return false;
  }

  const connection = value as Partial<ZohoMailConnection>;

  const validMailboxes =
    connection.mailboxes === undefined ||
    (Array.isArray(connection.mailboxes) &&
      connection.mailboxes.every(
        (mailbox) =>
          mailbox &&
          typeof mailbox.accountId === "string" &&
          typeof mailbox.emailAddress === "string" &&
          typeof mailbox.filterByRecipient === "boolean"
      ));

  return (
    connection.version === 1 &&
    typeof connection.accountId === "string" &&
    typeof connection.emailAddress === "string" &&
    typeof connection.accountsServer === "string" &&
    typeof connection.mailApiBaseUrl === "string" &&
    typeof connection.encryptedRefreshToken === "string" &&
    typeof connection.encryptedAccessToken === "string" &&
    typeof connection.accessTokenExpiresAt === "number" &&
    typeof connection.connectedAt === "string" &&
    validMailboxes
  );
}

function getAccountAddresses(account: ZohoAccount) {
  return Array.from(
    new Set(
      [
        account.primaryEmailAddress,
        account.mailboxAddress,
        account.incomingUserName,
        ...(account.emailAddress || [])
          .filter((address) => address.isConfirmed !== false)
          .map((address) => address.mailId)
      ]
        .filter((address): address is string => Boolean(address?.trim()))
        .map((address) => address.trim().toLowerCase())
    )
  );
}

export async function getZohoMailConnection(
  userId: string,
  mailboxKind: ZohoMailboxKind = "personal"
) {
  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const value = user.privateMetadata[ZOHO_MAIL_METADATA_KEYS[mailboxKind]];

  return isZohoMailConnection(value) ? value : null;
}

async function saveZohoMailConnection(
  userId: string,
  connection: ZohoMailConnection | null,
  mailboxKind: ZohoMailboxKind = "personal"
) {
  const client = await clerkClient();

  await client.users.updateUserMetadata(userId, {
    privateMetadata: {
      [ZOHO_MAIL_METADATA_KEYS[mailboxKind]]: connection
    }
  });
}

export async function getZohoMailboxConnectionState(
  userId: string,
  approvedEmail: string
) {
  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const personalValue =
    user.privateMetadata[ZOHO_MAIL_METADATA_KEYS.personal];
  const companyValue =
    user.privateMetadata[ZOHO_MAIL_METADATA_KEYS.company];
  const personalConnection = isZohoMailConnection(personalValue)
    ? personalValue
    : null;
  const companyConnection = isZohoMailConnection(companyValue)
    ? companyValue
    : null;
  const normalizedApprovedEmail = approvedEmail.trim().toLowerCase();

  return {
    personalConnected:
      personalConnection?.emailAddress.trim().toLowerCase() ===
      normalizedApprovedEmail,
    companyConnected:
      companyConnection?.emailAddress.trim().toLowerCase() ===
      ZOHO_COMPANY_MAILBOX
  };
}

async function fetchZohoJson<T>(url: string, accessToken: string) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      Authorization: `Zoho-oauthtoken ${accessToken}`
    },
    cache: "no-store",
    signal: AbortSignal.timeout(ZOHO_REQUEST_TIMEOUT_MS)
  });

  if (!response.ok) {
    throw new Error(`Zoho Mail request failed with status ${response.status}.`);
  }

  return (await response.json()) as T;
}

async function updateZohoJson<T>(
  url: string,
  accessToken: string,
  body: Record<string, unknown>
) {
  const response = await fetch(url, {
    method: "PUT",
    headers: {
      Accept: "application/json",
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(ZOHO_REQUEST_TIMEOUT_MS)
  });

  if (!response.ok) {
    throw new Error(`Zoho Mail request failed with status ${response.status}.`);
  }

  return (await response.json()) as T;
}

function tokenExpiry(expiresIn: number | undefined) {
  const safeExpiresIn =
    typeof expiresIn === "number" && expiresIn > 0 ? expiresIn : 3600;

  return Date.now() + safeExpiresIn * 1000;
}

export async function exchangeZohoAuthorizationCode({
  code,
  codeVerifier,
  accountsServer,
  config
}: {
  code: string;
  codeVerifier: string;
  accountsServer: string;
  config: ZohoOAuthConfig;
}) {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: "authorization_code",
    redirect_uri: config.redirectUri,
    code,
    code_verifier: codeVerifier
  });
  const response = await fetch(`${accountsServer}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(ZOHO_REQUEST_TIMEOUT_MS)
  });
  const token = (await response.json()) as ZohoTokenResponse;

  if (!response.ok || !token.access_token || !token.refresh_token) {
    throw new Error(
      token.error_description ||
        token.error ||
        "Zoho did not return the required offline access token."
    );
  }

  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: tokenExpiry(token.expires_in)
  };
}

export async function createZohoMailConnection({
  userId,
  expectedEmail,
  mailboxKind,
  accessToken,
  refreshToken,
  expiresAt,
  accountsServer,
  mailApiBaseUrl
}: {
  userId: string;
  expectedEmail: string;
  mailboxKind: ZohoMailboxKind;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  accountsServer: string;
  mailApiBaseUrl: string;
}) {
  const response = await fetchZohoJson<ZohoApiList<ZohoAccount>>(
    `${mailApiBaseUrl}/api/accounts`,
    accessToken
  );
  const normalizedExpectedEmail = expectedEmail.trim().toLowerCase();
  const accounts = response.data || [];
  const availableAddresses = Array.from(
    new Set(accounts.flatMap((item) => getAccountAddresses(item)))
  ).slice(0, 10);
  const account = accounts.find((item) =>
    getAccountAddresses(item).includes(normalizedExpectedEmail)
  );

  if (!account?.accountId) {
    throw new ZohoMailboxMismatchError(availableAddresses);
  }

  const connection: ZohoMailConnection = {
    version: 1,
    accountId: account.accountId,
    emailAddress: normalizedExpectedEmail,
    accountsServer,
    mailApiBaseUrl,
    encryptedRefreshToken: encryptToken(refreshToken),
    encryptedAccessToken: encryptToken(accessToken),
    accessTokenExpiresAt: expiresAt,
    connectedAt: new Date().toISOString(),
    mailboxes: [
      {
        accountId: account.accountId,
        emailAddress: normalizedExpectedEmail,
        filterByRecipient: false
      }
    ]
  };

  await saveZohoMailConnection(userId, connection, mailboxKind);

  return connection;
}

async function getValidAccessToken(
  userId: string,
  connection: ZohoMailConnection,
  mailboxKind: ZohoMailboxKind
) {
  if (connection.accessTokenExpiresAt > Date.now() + TOKEN_EXPIRY_SAFETY_MS) {
    return decryptToken(connection.encryptedAccessToken);
  }

  const config = getZohoOAuthConfig();

  if (!config) {
    throw new Error("Zoho Mail integration is not configured.");
  }

  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: "refresh_token",
    refresh_token: decryptToken(connection.encryptedRefreshToken)
  });
  const response = await fetch(
    `${connection.accountsServer}/oauth/v2/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(ZOHO_REQUEST_TIMEOUT_MS)
    }
  );
  const token = (await response.json()) as ZohoTokenResponse;

  if (!response.ok || !token.access_token) {
    throw new Error(
      token.error_description ||
        token.error ||
        "Zoho Mail authorization has expired."
    );
  }

  const updatedConnection: ZohoMailConnection = {
    ...connection,
    encryptedAccessToken: encryptToken(token.access_token),
    accessTokenExpiresAt: tokenExpiry(token.expires_in)
  };

  await saveZohoMailConnection(userId, updatedConnection, mailboxKind);

  return token.access_token;
}

function parseZohoTimestamp(value?: string) {
  if (!value) {
    return null;
  }

  const timestamp = Number(value);

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const date = new Date(timestamp);

  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function parseZohoCount(value: number | string | undefined) {
  if (value === undefined) {
    return null;
  }

  const count = Number(value);
  return Number.isFinite(count) && count >= 0 ? count : null;
}

function getZohoFolderKey(folder: ZohoFolder): ZohoMailFolderKey | null {
  const identity = (folder.path || folder.folderName || folder.folderType || "")
    .replace(/^\/+/, "")
    .trim()
    .toLowerCase();

  if (identity === "junk") {
    return "spam";
  }

  return isZohoMailFolderKey(identity) ? identity : null;
}

async function getZohoMailFolders(
  connection: ZohoMailConnection,
  accountId: string,
  accessToken: string
) {
  const folders = await fetchZohoJson<ZohoApiList<ZohoFolder>>(
    `${connection.mailApiBaseUrl}/api/accounts/${encodeURIComponent(
      accountId
    )}/folders`,
    accessToken
  );
  const folderOrder = new Map(
    ZOHO_MAIL_FOLDER_KEYS.map((key, index) => [key, index])
  );

  return (folders.data || [])
    .flatMap((folder): ZohoMailFolderSummary[] => {
      const key = getZohoFolderKey(folder);

      if (!key || !folder.folderId) {
        return [];
      }

      return [
        {
          key,
          id: folder.folderId,
          name: key === "spam" ? "Junk" : folder.folderName?.trim() || key,
          unreadCount: parseZohoCount(folder.unreadCount),
          messageCount: parseZohoCount(folder.messageCount)
        }
      ];
    })
    .sort(
      (left, right) =>
        (folderOrder.get(left.key) ?? 99) - (folderOrder.get(right.key) ?? 99)
    );
}

function decodeHtmlEntity(entity: string) {
  const namedEntities: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: "\""
  };

  if (entity.startsWith("#x")) {
    const codePoint = Number.parseInt(entity.slice(2), 16);
    return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : "";
  }

  if (entity.startsWith("#")) {
    const codePoint = Number.parseInt(entity.slice(1), 10);
    return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : "";
  }

  return namedEntities[entity.toLowerCase()] ?? `&${entity};`;
}

function htmlToPlainText(value: string) {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\s*li\b[^>]*>/gi, "\n• ")
    .replace(/<\/(?:div|p|h[1-6]|li|table|tr|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&([a-zA-Z]+|#\d+|#x[\da-fA-F]+);/g, (_, entity: string) =>
      decodeHtmlEntity(entity)
    )
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function getZohoMailFolder(
  userId: string,
  approvedEmail: string,
  requestedMailbox?: string,
  requestedFolder: ZohoMailFolderKey = "inbox"
): Promise<ZohoInboxResult> {
  if (!getZohoOAuthConfig() || !process.env.ZOHO_MAIL_TOKEN_ENCRYPTION_KEY) {
    return { status: "not_configured" };
  }

  const normalizedApprovedEmail = approvedEmail.trim().toLowerCase();
  const normalizedRequestedMailbox = requestedMailbox?.trim().toLowerCase();
  const mailboxKind: ZohoMailboxKind =
    normalizedRequestedMailbox === ZOHO_COMPANY_MAILBOX
      ? "company"
      : "personal";
  const expectedEmail =
    mailboxKind === "company" ? ZOHO_COMPANY_MAILBOX : normalizedApprovedEmail;
  const connection = await getZohoMailConnection(userId, mailboxKind);

  if (!connection) {
    return { status: "disconnected" };
  }

  if (
    connection.emailAddress.trim().toLowerCase() !==
    expectedEmail
  ) {
    return {
      status: "error",
      message: "The connected mailbox no longer matches this personnel account."
    };
  }

  try {
    const accessToken = await getValidAccessToken(
      userId,
      connection,
      mailboxKind
    );
    const selectedMailbox = {
      accountId: connection.accountId,
      emailAddress: expectedEmail,
      filterByRecipient: false
    };
    const folders = await getZohoMailFolders(
      connection,
      selectedMailbox.accountId,
      accessToken
    );
    const activeFolder =
      folders.find((folder) => folder.key === requestedFolder) ||
      folders.find((folder) => folder.key === "inbox");

    if (!activeFolder) {
      throw new Error("The requested Zoho Mail folder was not found.");
    }

    const query = new URLSearchParams({
      folderId: activeFolder.id,
      start: "1",
      limit: "50",
      sortBy: "date",
      sortorder: "false",
      includeto: "true"
    });
    const messages = await fetchZohoJson<ZohoApiList<ZohoMessage>>(
      `${connection.mailApiBaseUrl}/api/accounts/${encodeURIComponent(
        selectedMailbox.accountId
      )}/messages/view?${query.toString()}`,
      accessToken
    );

    const visibleMessages = selectedMailbox.filterByRecipient
      ? (messages.data || []).filter((message) =>
          message.toAddress
            ?.toLowerCase()
            .includes(selectedMailbox.emailAddress.toLowerCase())
        )
      : messages.data || [];

    return {
      status: "connected",
      emailAddress: selectedMailbox.emailAddress,
      mailboxes: [expectedEmail],
      activeFolder,
      folders,
      messages: visibleMessages.flatMap((message) => {
        if (!message.messageId) {
          return [];
        }

        return [
          {
            id: message.messageId,
            folderId: message.folderId || activeFolder.id,
            subject: message.subject?.trim() || "(No subject)",
            sender: message.sender?.trim() || message.fromAddress || "Unknown sender",
            fromAddress: message.fromAddress?.trim() || "",
            toAddress: message.toAddress?.trim() || "",
            preview: message.summary?.trim() || "No preview available.",
            receivedAt: parseZohoTimestamp(
              message.receivedTime || message.sentDateInGMT
            ),
            isRead: message.status === "1",
            hasAttachment: message.hasAttachment === "1"
          }
        ];
      })
    };
  } catch {
    return {
      status: "error",
      emailAddress: connection.emailAddress,
      message:
        "The mailbox is connected, but the inbox could not be loaded. Try again or reconnect Zoho Mail."
    };
  }
}

export async function getZohoInbox(
  userId: string,
  approvedEmail: string,
  requestedMailbox?: string
) {
  return getZohoMailFolder(
    userId,
    approvedEmail,
    requestedMailbox,
    "inbox"
  );
}

export async function getZohoMessageContent(
  userId: string,
  approvedEmail: string,
  requestedMailbox: string | undefined,
  requestedFolder: ZohoMailFolderKey,
  messageId: string
): Promise<ZohoMessageContentResult> {
  const normalizedApprovedEmail = approvedEmail.trim().toLowerCase();
  const normalizedRequestedMailbox = requestedMailbox?.trim().toLowerCase();
  const mailboxKind: ZohoMailboxKind =
    normalizedRequestedMailbox === ZOHO_COMPANY_MAILBOX
      ? "company"
      : "personal";
  const expectedEmail =
    mailboxKind === "company" ? ZOHO_COMPANY_MAILBOX : normalizedApprovedEmail;
  const connection = await getZohoMailConnection(userId, mailboxKind);

  if (
    !connection ||
    connection.emailAddress.trim().toLowerCase() !==
      expectedEmail
  ) {
    return {
      status: "error",
      message: "Secure mail access is unavailable for this account."
    };
  }

  try {
    const accessToken = await getValidAccessToken(
      userId,
      connection,
      mailboxKind
    );
    const selectedMailbox = {
      accountId: connection.accountId,
      emailAddress: expectedEmail,
      filterByRecipient: false
    };
    const folders = await getZohoMailFolders(
      connection,
      selectedMailbox.accountId,
      accessToken
    );
    const activeFolder = folders.find(
      (folder) => folder.key === requestedFolder
    );

    if (!activeFolder) {
      return {
        status: "error",
        message: "This Zoho Mail folder is unavailable."
      };
    }
    const response = await fetchZohoJson<ZohoApiItem<ZohoMessageContent>>(
      `${connection.mailApiBaseUrl}/api/accounts/${encodeURIComponent(
        selectedMailbox.accountId
      )}/folders/${encodeURIComponent(
        activeFolder.id
      )}/messages/${encodeURIComponent(messageId)}/content?includeBlockContent=false`,
      accessToken
    );
    const rawContent = response.data?.content || response.data?.blockContent || "";

    return {
      status: "connected",
      messageId,
      content:
        htmlToPlainText(rawContent) || "This message does not contain readable text."
    };
  } catch {
    return {
      status: "error",
      message: "This message could not be opened. Try refreshing the inbox."
    };
  }
}

export async function updateZohoMailMessages(
  userId: string,
  approvedEmail: string,
  requestedMailbox: string,
  action: ZohoMailAction,
  messageIds: string[]
): Promise<ZohoMailActionResult> {
  const normalizedApprovedEmail = approvedEmail.trim().toLowerCase();
  const normalizedRequestedMailbox = requestedMailbox.trim().toLowerCase();
  const mailboxKind: ZohoMailboxKind =
    normalizedRequestedMailbox === ZOHO_COMPANY_MAILBOX
      ? "company"
      : "personal";
  const expectedEmail =
    mailboxKind === "company" ? ZOHO_COMPANY_MAILBOX : normalizedApprovedEmail;
  const connection = await getZohoMailConnection(userId, mailboxKind);

  if (
    !connection ||
    connection.emailAddress.trim().toLowerCase() !== expectedEmail
  ) {
    return {
      status: "error",
      message: "Secure mail access is unavailable for this account."
    };
  }

  try {
    const accessToken = await getValidAccessToken(
      userId,
      connection,
      mailboxKind
    );
    const body: Record<string, unknown> = {
      mode:
        action === "mark_read"
          ? "markAsRead"
          : action === "mark_unread"
            ? "markAsUnread"
            : action === "archive"
              ? "archiveMails"
              : "moveMessage",
      messageId: messageIds
    };

    if (action === "trash") {
      const folders = await getZohoMailFolders(
        connection,
        connection.accountId,
        accessToken
      );
      const trashFolder = folders.find((folder) => folder.key === "trash");

      if (!trashFolder) {
        return {
          status: "error",
          message: "The Zoho Trash folder is unavailable."
        };
      }

      body.destfolderId = trashFolder.id;
    }

    const result = await updateZohoJson<ZohoApiItem<unknown>>(
      `${connection.mailApiBaseUrl}/api/accounts/${encodeURIComponent(
        connection.accountId
      )}/updatemessage`,
      accessToken,
      body
    );

    if (result.status?.code && result.status.code !== 200) {
      throw new Error(result.status.description || "Zoho rejected the action.");
    }

    return { status: "updated" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    return {
      status: "error",
      message: message.includes("401") || message.includes("403")
        ? "Reconnect this Zoho mailbox once to approve mail organization permissions."
        : "Zoho could not update the selected messages. Try again."
    };
  }
}

export async function disconnectZohoMail(
  userId: string,
  mailboxKind: ZohoMailboxKind = "personal"
) {
  const connection = await getZohoMailConnection(userId, mailboxKind);

  if (connection) {
    try {
      const body = new URLSearchParams({
        token: decryptToken(connection.encryptedRefreshToken)
      });

      await fetch(`${connection.accountsServer}/oauth/v2/token/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(ZOHO_REQUEST_TIMEOUT_MS)
      });
    } catch {
      // Local access is still removed if Zoho is temporarily unavailable.
    }
  }

  await saveZohoMailConnection(userId, null, mailboxKind);
}
