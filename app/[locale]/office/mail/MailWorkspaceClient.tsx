"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ZohoInboxMessage,
  ZohoMailAction,
  ZohoMailFolderKey,
  ZohoMailFolderSummary
} from "../../../lib/zoho-mail";

type MailWorkspaceClientProps = {
  locale: string;
  mailbox: string;
  mailboxKind: "personal" | "company";
  initialFolder: ZohoMailFolderSummary;
  initialFolders: ZohoMailFolderSummary[];
  initialMessages: ZohoInboxMessage[];
};

type FolderResponse =
  | {
      ok: true;
      activeFolder: ZohoMailFolderSummary;
      folders: ZohoMailFolderSummary[];
      messages: ZohoInboxMessage[];
    }
  | { ok: false; message: string };

type MessageResponse =
  | { ok: true; messageId: string; content: string }
  | { ok: false; message: string };

type ActionResponse =
  | { ok: true }
  | { ok: false; message: string };

function formatMessageDate(value: string | null, locale: string) {
  if (!value) {
    return "";
  }

  try {
    const date = new Date(value);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    return new Intl.DateTimeFormat(
      locale,
      isToday
        ? { hour: "2-digit", minute: "2-digit" }
        : { month: "short", day: "numeric" }
    ).format(date);
  } catch {
    return "";
  }
}

function folderLabel(folder: ZohoMailFolderSummary) {
  return folder.key === "spam" ? "Junk" : folder.name;
}

function withLoadedUnreadCount(
  folders: ZohoMailFolderSummary[],
  folderKey: ZohoMailFolderKey,
  messages: ZohoInboxMessage[],
  previousFolders: ZohoMailFolderSummary[] = []
) {
  const unreadCount = messages.filter((message) => !message.isRead).length;
  const previousByKey = new Map(
    previousFolders.map((folder) => [folder.key, folder])
  );

  return folders.map((folder) => {
    const previous = previousByKey.get(folder.key);
    const merged = {
      ...folder,
      unreadCount: folder.unreadCount ?? previous?.unreadCount ?? null,
      messageCount: folder.messageCount ?? previous?.messageCount ?? null
    };

    return folder.key === folderKey
      ? { ...merged, unreadCount, messageCount: messages.length }
      : merged;
  });
}

export default function MailWorkspaceClient({
  locale,
  mailbox,
  mailboxKind,
  initialFolder,
  initialFolders,
  initialMessages
}: MailWorkspaceClientProps) {
  const [activeFolder, setActiveFolder] = useState(initialFolder);
  const [folders, setFolders] = useState(() =>
    withLoadedUnreadCount(initialFolders, initialFolder.key, initialMessages)
  );
  const [messages, setMessages] = useState(initialMessages);
  const [selectedMessage, setSelectedMessage] =
    useState<ZohoInboxMessage | null>(null);
  const [messageContent, setMessageContent] = useState("");
  const [messageError, setMessageError] = useState("");
  const [folderError, setFolderError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(
    () => new Set()
  );
  const [isApplyingAction, setIsApplyingAction] = useState(false);
  const [isWandaReviewOpen, setIsWandaReviewOpen] = useState(false);
  const [isLoadingMessage, setIsLoadingMessage] = useState(false);
  const [isLoadingFolder, setIsLoadingFolder] = useState(false);
  const [notification, setNotification] = useState<ZohoInboxMessage | null>(null);
  const messageController = useRef<AbortController | null>(null);
  const folderController = useRef<AbortController | null>(null);
  const inboxMessageIds = useRef<Set<string> | null>(
    initialFolder.key === "inbox"
      ? new Set(initialMessages.map((message) => message.id))
      : null
  );
  const activeFolderRef = useRef(activeFolder.key);

  useEffect(() => {
    activeFolderRef.current = activeFolder.key;
  }, [activeFolder.key]);

  useEffect(() => {
    return () => {
      messageController.current?.abort();
      folderController.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!notification) {
      return;
    }

    const timeout = window.setTimeout(() => setNotification(null), 6500);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  const fetchFolder = useCallback(
    async (folder: ZohoMailFolderKey, signal?: AbortSignal) => {
      const query = new URLSearchParams({ mailbox, folder });
      const response = await fetch(`/api/office/mail/folder?${query}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal
      });
      const result = (await response.json()) as FolderResponse;

      if (!response.ok || !result.ok) {
        throw new Error(
          result.ok ? "The folder could not be loaded." : result.message
        );
      }

      return result;
    },
    [mailbox]
  );

  useEffect(() => {
    let isDisposed = false;

    async function checkForNewMail() {
      if (document.visibilityState !== "visible") {
        return;
      }

      try {
        const result = await fetchFolder("inbox");

        if (isDisposed) {
          return;
        }

        const previousIds = inboxMessageIds.current;
        const newUnread = previousIds
          ? result.messages.find(
              (message) => !message.isRead && !previousIds.has(message.id)
            )
          : null;

        inboxMessageIds.current = new Set(
          result.messages.map((message) => message.id)
        );
        setFolders((previous) =>
          withLoadedUnreadCount(
            result.folders,
            "inbox",
            result.messages,
            previous
          )
        );

        if (activeFolderRef.current === "inbox") {
          setMessages(result.messages);
        }

        if (newUnread) {
          setNotification(newUnread);
        }
      } catch {
        // Background checks stay quiet; manual refresh still surfaces errors.
      }
    }

    const interval = window.setInterval(checkForNewMail, 60_000);
    return () => {
      isDisposed = true;
      window.clearInterval(interval);
    };
  }, [fetchFolder]);

  async function selectFolder(folder: ZohoMailFolderKey) {
    if (folder === activeFolder.key || isLoadingFolder) {
      return;
    }

    folderController.current?.abort();
    messageController.current?.abort();
    const controller = new AbortController();
    folderController.current = controller;
    setSelectedMessage(null);
    setMessageContent("");
    setMessageError("");
    setFolderError("");
    setActionError("");
    setActionNotice("");
    setSelectedMessageIds(new Set());
    setIsWandaReviewOpen(false);
    setIsLoadingFolder(true);

    try {
      const result = await fetchFolder(folder, controller.signal);
      setActiveFolder(result.activeFolder);
      activeFolderRef.current = result.activeFolder.key;
      setMessages(result.messages);
      setFolders((previous) =>
        withLoadedUnreadCount(
          result.folders,
          result.activeFolder.key,
          result.messages,
          previous
        )
      );

    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setFolderError(
        error instanceof Error ? error.message : "The folder could not be loaded."
      );
    } finally {
      if (folderController.current === controller) {
        setIsLoadingFolder(false);
      }
    }
  }

  async function refreshFolder() {
    if (isLoadingFolder) {
      return;
    }

    setFolderError("");
    setIsLoadingFolder(true);

    try {
      const result = await fetchFolder(activeFolder.key);
      setMessages(result.messages);
      setFolders((previous) =>
        withLoadedUnreadCount(
          result.folders,
          result.activeFolder.key,
          result.messages,
          previous
        )
      );

      if (activeFolder.key === "inbox") {
        inboxMessageIds.current = new Set(
          result.messages.map((message) => message.id)
        );
      }
    } catch (error) {
      setFolderError(
        error instanceof Error ? error.message : "The folder could not be refreshed."
      );
    } finally {
      setIsLoadingFolder(false);
    }
  }

  async function openMessage(message: ZohoInboxMessage) {
    messageController.current?.abort();
    const controller = new AbortController();
    messageController.current = controller;

    setSelectedMessage(message);
    setMessageContent("");
    setMessageError("");
    setIsLoadingMessage(true);

    try {
      const query = new URLSearchParams({
        mailbox,
        folder: activeFolder.key,
        message: message.id
      });
      const response = await fetch(`/api/office/mail/message?${query}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      const result = (await response.json()) as MessageResponse;

      if (!response.ok || !result.ok) {
        throw new Error(
          result.ok ? "This message could not be opened." : result.message
        );
      }

      setMessageContent(result.content);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setMessageError(
        error instanceof Error
          ? error.message
          : "This message could not be opened."
      );
    } finally {
      if (messageController.current === controller) {
        setIsLoadingMessage(false);
      }
    }
  }

  function closeMessage() {
    messageController.current?.abort();
    messageController.current = null;
    setSelectedMessage(null);
    setMessageContent("");
    setMessageError("");
    setIsLoadingMessage(false);
  }

  function toggleMessageSelection(messageId: string) {
    setSelectedMessageIds((previous) => {
      const next = new Set(previous);

      if (next.has(messageId)) {
        next.delete(messageId);
      } else {
        next.add(messageId);
      }

      return next;
    });
    setActionError("");
    setActionNotice("");
  }

  function toggleAllMessages() {
    setSelectedMessageIds((previous) =>
      previous.size === messages.length
        ? new Set()
        : new Set(messages.map((message) => message.id))
    );
    setActionError("");
    setActionNotice("");
  }

  function clearSelection() {
    setSelectedMessageIds(new Set());
    setIsWandaReviewOpen(false);
    setActionError("");
  }

  async function applyBulkAction(action: ZohoMailAction) {
    const messageIds = Array.from(selectedMessageIds);

    if (messageIds.length === 0 || isApplyingAction) {
      return;
    }

    if (
      action === "trash" &&
      !window.confirm(
        `Move ${messageIds.length} selected message${
          messageIds.length === 1 ? "" : "s"
        } to Trash?`
      )
    ) {
      return;
    }

    setActionError("");
    setActionNotice("");
    setIsApplyingAction(true);

    try {
      const response = await fetch("/api/office/mail/actions", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ mailbox, action, messageIds })
      });
      const result = (await response.json()) as ActionResponse;

      if (!response.ok || !result.ok) {
        throw new Error(
          result.ok ? "The selected messages could not be updated." : result.message
        );
      }

      if (selectedMessage && selectedMessageIds.has(selectedMessage.id)) {
        closeMessage();
      }

      const refreshed = await fetchFolder(activeFolder.key);
      setMessages(refreshed.messages);
      setFolders((previous) =>
        withLoadedUnreadCount(
          refreshed.folders,
          refreshed.activeFolder.key,
          refreshed.messages,
          previous
        )
      );
      setSelectedMessageIds(new Set());
      setIsWandaReviewOpen(false);
      setActionNotice(
        action === "mark_read"
          ? "Selected messages marked as read."
          : action === "mark_unread"
            ? "Selected messages marked as unread."
            : action === "archive"
              ? "Selected messages archived."
              : "Selected messages moved to Trash."
      );
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "The selected messages could not be updated."
      );
    } finally {
      setIsApplyingAction(false);
    }
  }

  const allMessagesSelected =
    messages.length > 0 && selectedMessageIds.size === messages.length;
  const selectedMessages = messages.filter((message) =>
    selectedMessageIds.has(message.id)
  );

  return (
    <div className="office-mail-browser">
      <nav className="office-mail-folders" aria-label="Mail folders">
        {folders.map((folder) => (
          <button
            aria-current={folder.key === activeFolder.key ? "page" : undefined}
            className={folder.key === activeFolder.key ? "is-active" : ""}
            key={folder.id}
            onClick={() => selectFolder(folder.key)}
            type="button"
          >
            <span>{folderLabel(folder)}</span>
            {folder.unreadCount ? (
              <strong aria-label={`${folder.unreadCount} unread`}>
                {folder.unreadCount > 99 ? "99+" : folder.unreadCount}
              </strong>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="office-mail-folder-content">
        <div className="office-mail-folder-header">
          <div>
            <h2>{folderLabel(activeFolder)}</h2>
            <p>{mailbox}</p>
          </div>
          <div className="office-mail-folder-actions">
            <button
              disabled={isLoadingFolder}
              onClick={refreshFolder}
              type="button"
            >
              {isLoadingFolder ? "Refreshing…" : "Refresh"}
            </button>
            <form action="/api/office/mail/zoho/disconnect" method="post">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="mailboxKind" value={mailboxKind} />
              <button type="submit">Disconnect</button>
            </form>
          </div>
        </div>

        {folderError ? <div className="office-mail-error">{folderError}</div> : null}
        {actionError ? <div className="office-mail-error">{actionError}</div> : null}
        {actionNotice ? (
          <div className="office-mail-notice">{actionNotice}</div>
        ) : null}

        {selectedMessageIds.size > 0 ? (
          <div className="office-mail-bulk-actions" aria-label="Selected mail actions">
            <strong>
              {selectedMessageIds.size} selected
            </strong>
            <button
              disabled={isApplyingAction}
              onClick={() => void applyBulkAction("mark_read")}
              type="button"
            >
              Mark read
            </button>
            <button
              disabled={isApplyingAction}
              onClick={() => void applyBulkAction("mark_unread")}
              type="button"
            >
              Mark unread
            </button>
            <button
              disabled={isApplyingAction}
              onClick={() => void applyBulkAction("archive")}
              type="button"
            >
              Archive
            </button>
            <button
              className="is-danger"
              disabled={isApplyingAction}
              onClick={() => void applyBulkAction("trash")}
              type="button"
            >
              Delete
            </button>
            <button
              className="is-wanda"
              disabled={isApplyingAction}
              onClick={() => setIsWandaReviewOpen(true)}
              type="button"
            >
              Let W.A.N.D.A. manage
            </button>
            <button
              className="is-clear"
              disabled={isApplyingAction}
              onClick={clearSelection}
              type="button"
            >
              Clear
            </button>
          </div>
        ) : null}

        {isWandaReviewOpen && selectedMessages.length > 0 ? (
          <section
            aria-labelledby="wanda-mail-review-title"
            className="office-wanda-review"
            role="dialog"
          >
            <div className="office-wanda-review-header">
              <div>
                <span>W.A.N.D.A.</span>
                <p>Wang Administrative Network &amp; Digital Assistant</p>
                <h2 id="wanda-mail-review-title">Mail Review</h2>
                <p>
                  {selectedMessages.length} selected message
                  {selectedMessages.length === 1 ? " is" : "s are"} staged for
                  assisted review.
                </p>
              </div>
              <button onClick={() => setIsWandaReviewOpen(false)} type="button">
                Close review
              </button>
            </div>
            <div className="office-wanda-review-grid">
              <div>
                <strong>Selected correspondence</strong>
                <ul>
                  {selectedMessages.map((message) => (
                    <li key={message.id}>
                      <span>{message.sender}</span>
                      {message.subject}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <strong>Planned assistance</strong>
                <ul>
                  <li>Summarize the correspondence</li>
                  <li>Identify actions and deadlines</li>
                  <li>Suggest Company or Project links</li>
                  <li>Prepare reply drafts for review</li>
                </ul>
              </div>
            </div>
            <p className="office-wanda-review-safety">
              Human approval is required before W.A.N.D.A. sends, moves,
              archives, or deletes mail. Automated analysis is not connected yet.
            </p>
          </section>
        ) : null}

        <div
          className={`office-mail-workspace${
            selectedMessage ? " has-selection" : ""
          }`}
        >
          <div className="office-mail-list-panel" aria-busy={isLoadingFolder}>
            <div className="office-mail-list-heading">
              <label className="office-mail-select-all">
                <input
                  checked={allMessagesSelected}
                  disabled={messages.length === 0 || isApplyingAction}
                  onChange={toggleAllMessages}
                  type="checkbox"
                />
                <span>Select all messages</span>
              </label>
              <strong className="office-mail-list-title">Messages</strong>
              <span className="office-mail-count">{messages.length}</span>
            </div>

            {messages.length === 0 ? (
              <div className="office-empty-state">
                No messages in {folderLabel(activeFolder).toLowerCase()}.
              </div>
            ) : (
              <div className="office-mail-list">
                {messages.map((message) => (
                  <div
                    className={`office-mail-row${
                      selectedMessageIds.has(message.id) ? " is-checked" : ""
                    }`}
                    key={message.id}
                  >
                    <label className="office-mail-select-message">
                      <input
                        aria-label={`Select email: ${message.subject}`}
                        checked={selectedMessageIds.has(message.id)}
                        disabled={isApplyingAction}
                        onChange={() => toggleMessageSelection(message.id)}
                        type="checkbox"
                      />
                    </label>
                    <button
                      aria-current={
                        message.id === selectedMessage?.id ? "true" : undefined
                      }
                      aria-label={`Open email: ${message.subject}`}
                      className={`office-mail-item${
                        message.isRead ? "" : " is-unread"
                      }${
                        message.id === selectedMessage?.id ? " is-selected" : ""
                      }`}
                      onClick={() => openMessage(message)}
                      type="button"
                    >
                      <span className="office-mail-row-unread" aria-hidden="true" />
                      <span className="office-mail-row-sender">
                        {activeFolder.key === "sent" && message.toAddress
                          ? message.toAddress
                          : message.sender}
                      </span>
                      <span className="office-mail-row-copy">
                        <strong>{message.subject}</strong>
                        <span>{message.preview}</span>
                      </span>
                      {message.hasAttachment ? (
                        <span
                          className="office-mail-row-attachment"
                          title="Attachment"
                        >
                          Attachment
                        </span>
                      ) : null}
                      <time>{formatMessageDate(message.receivedAt, locale)}</time>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selectedMessage ? (
            <article className="office-mail-reader" aria-busy={isLoadingMessage}>
              <div className="office-mail-reader-header">
                <div>
                  <button
                    className="office-mail-reader-back"
                    onClick={closeMessage}
                    type="button"
                  >
                    Back to {folderLabel(activeFolder).toLowerCase()}
                  </button>
                  <h2>{selectedMessage.subject}</h2>
                  <p>
                    {selectedMessage.sender}
                    {selectedMessage.fromAddress
                      ? ` · ${selectedMessage.fromAddress}`
                      : ""}
                  </p>
                </div>
                <div className="office-mail-reader-meta">
                  <small>
                    {formatMessageDate(selectedMessage.receivedAt, locale)}
                  </small>
                  {selectedMessage.hasAttachment ? (
                    <small>Has attachment</small>
                  ) : null}
                </div>
              </div>

              {isLoadingMessage ? (
                <div className="office-empty-state" role="status">
                  Loading message…
                </div>
              ) : messageError ? (
                <div className="office-mail-error">{messageError}</div>
              ) : (
                <div className="office-mail-message-body">{messageContent}</div>
              )}
            </article>
          ) : null}
        </div>
      </div>

      {notification ? (
        <button
          className="office-mail-toast"
          onClick={() => {
            setNotification(null);
            if (activeFolder.key === "inbox") {
              void openMessage(notification);
            } else {
              void selectFolder("inbox");
            }
          }}
          type="button"
        >
          <span>New mail</span>
          <strong>{notification.sender}</strong>
          <small>{notification.subject}</small>
        </button>
      ) : null}
    </div>
  );
}
