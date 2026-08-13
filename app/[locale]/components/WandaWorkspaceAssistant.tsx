"use client";

import { useUser } from "@clerk/nextjs";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type WandaMessage = {
  id: string;
  senderUserId?: string;
  senderEmail?: string;
  senderName?: string;
  text: string;
  createdAt: string;
};

type WandaWorkspaceAssistantProps = {
  roleLabel?: string;
};

const sectionNames: Record<string, string> = {
  mail: "Mail",
  chat: "Chat",
  contacts: "Contacts",
  projects: "Projects",
  rfqs: "RFQs",
  finance: "Finance",
  documents: "Documents",
  tasks: "Tasks",
  reminders: "Reminders",
  personnel: "Personnel",
  settings: "Settings",
  portal: "Workspace",
  office: "Office dashboard"
};

function detectAccessRegion() {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return [
      "Asia/Shanghai",
      "Asia/Chongqing",
      "Asia/Harbin",
      "Asia/Urumqi",
      "PRC"
    ].includes(timeZone)
      ? "china"
      : "international";
  } catch {
    return undefined;
  }
}

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function WandaWorkspaceAssistant({
  roleLabel = "Wang Corp user"
}: WandaWorkspaceAssistantProps) {
  const pathname = usePathname();
  const { user } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<WandaMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const hasLoadedConversationRef = useRef(false);

  const section = useMemo(() => {
    const parts = pathname.split("/").filter(Boolean);
    const routePart = parts.at(-1) ?? "workspace";
    return sectionNames[routePart] ?? "Wang Corp platform";
  }, [pathname]);

  const suggestions = useMemo(() => {
    if (section === "Mail") {
      return ["Summarize what I should check here.", "Help me draft a reply."];
    }
    if (section === "RFQs") {
      return ["Explain the next RFQ step.", "Help me structure the requirements."];
    }
    if (section === "Documents") {
      return ["What should I verify in this document?", "Help me classify this file."];
    }
    return ["Explain what I can do here.", "What should I do next?"];
  }, [section]);

  useEffect(() => {
    if (!isOpen || hasLoadedConversationRef.current) return;

    let isActive = true;
    hasLoadedConversationRef.current = true;

    void fetch("/api/workspace/wanda/messages", { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json()) as
          | WandaMessage[]
          | { message?: string };
        if (!response.ok || !Array.isArray(payload)) {
          throw new Error(
            !Array.isArray(payload) && payload.message
              ? payload.message
              : "Wanda's conversation could not be loaded."
          );
        }
        if (isActive) setMessages(payload);
      })
      .catch((nextError: unknown) => {
        if (isActive) {
          setError(
            nextError instanceof Error
              ? nextError.message
              : "Wanda's conversation could not be loaded."
          );
        }
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [isOpen, messages.length, isSending]);

  async function sendMessage(messageOverride?: string) {
    const message = (messageOverride ?? draft).trim();
    if (!message || isSending) return;

    const optimisticMessage: WandaMessage = {
      id: `wanda-web-user-${messages.length + 1}`,
      senderUserId: user?.id ?? "current-user",
      senderEmail: user?.primaryEmailAddress?.emailAddress,
      senderName: "You",
      text: message,
      createdAt: new Date().toISOString()
    };

    setMessages((current) => [...current, optimisticMessage]);
    setDraft("");
    setError("");
    setIsSending(true);

    try {
      const response = await fetch("/api/workspace/wanda/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          context: `${section} on the Wang Corp website`,
          accessRegion: detectAccessRegion()
        })
      });
      const payload = (await response.json()) as
        | (WandaMessage & { message?: string })
        | { message?: string };

      if (!response.ok || !("text" in payload)) {
        throw new Error(payload.message || "Wanda could not answer right now.");
      }

      setMessages((current) => [...current, payload]);
    } catch (nextError: unknown) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : "Wanda could not answer right now."
      );
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  return (
    <>
      <button
        type="button"
        className="wanda-workspace-launcher"
        aria-label={`Ask Wanda about ${section}`}
        aria-expanded={isOpen}
        onClick={() => {
          if (!hasLoadedConversationRef.current) {
            setIsLoading(true);
            setError("");
          }
          setIsOpen(true);
        }}
      >
        <span className="wanda-workspace-monogram">W</span>
        <span className="wanda-workspace-launcher-copy">
          <strong>Wanda</strong>
          <small>Ask about this page</small>
        </span>
      </button>

      <button
        type="button"
        className={`wanda-workspace-backdrop ${isOpen ? "is-open" : ""}`}
        aria-label="Close Wanda"
        tabIndex={isOpen ? 0 : -1}
        onClick={() => setIsOpen(false)}
      />

      <aside
        className={`wanda-workspace-panel ${isOpen ? "is-open" : ""}`}
        aria-label="Wanda assistant"
        aria-hidden={!isOpen}
      >
        <header className="wanda-workspace-header">
          <span className="wanda-workspace-monogram">W</span>
          <div>
            <strong>Wanda</strong>
            <small>{roleLabel} assistant</small>
          </div>
          <button
            type="button"
            aria-label="Close Wanda"
            onClick={() => setIsOpen(false)}
          >
            ×
          </button>
        </header>

        <div className="wanda-workspace-context">
          <span>Helping with</span>
          <strong>{section}</strong>
        </div>

        <div className="wanda-workspace-messages" aria-live="polite">
          {isLoading && messages.length === 0 ? (
            <p className="wanda-workspace-status">Loading conversation…</p>
          ) : null}

          {!isLoading && messages.length === 0 ? (
            <section className="wanda-workspace-welcome">
              <h2>How can I help here?</h2>
              <p>
                Ask me about the page underneath, or ask me to draft,
                summarize, translate, compare, research, or plan your next
                action.
              </p>
              <div className="wanda-workspace-suggestions">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isSending}
                    onClick={() => void sendMessage(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {messages.map((message) => {
            const isWanda =
              message.senderUserId === "wanda" ||
              message.senderEmail?.toLowerCase() === "wanda@wangaicorp.com";

            return (
              <article
                key={message.id}
                className={`wanda-workspace-message ${
                  isWanda ? "is-wanda" : "is-user"
                }`}
              >
                <strong>{isWanda ? "Wanda" : "You"}</strong>
                <p>{message.text}</p>
                <time>{formatTime(message.createdAt)}</time>
              </article>
            );
          })}

          {isSending ? (
            <p className="wanda-workspace-status">Wanda is thinking…</p>
          ) : null}
          {error ? <p className="wanda-workspace-error">{error}</p> : null}
          <div ref={messagesEndRef} />
        </div>

        <form className="wanda-workspace-composer" onSubmit={handleSubmit}>
          <textarea
            value={draft}
            maxLength={2_000}
            placeholder={`Ask Wanda about ${section.toLowerCase()}…`}
            aria-label="Message Wanda"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendMessage();
              }
            }}
          />
          <button type="submit" disabled={!draft.trim() || isSending}>
            Send
          </button>
        </form>
      </aside>
    </>
  );
}
