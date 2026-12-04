"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, UIMessage } from "ai";
import { Streamdown } from "streamdown";
import { Check, Copy, Download, Square } from "lucide-react";

import { Model } from "@openrouter/sdk/models/model";
import { useNonRefreshingQuery } from "@/hooks/useNonRefreshingQuery";
import { chatToMarkdown } from "@/lib/chat-export";
import {
  flushMessagesPersistence,
  updateChat,
  upsertChatMessages,
} from "@/lib/messages-store";

function conversationMessages(stored: UIMessage[]) {
  const withoutSystem = stored.filter((message) => message.role !== "system");
  return withoutSystem.length > 0 ? withoutSystem : undefined;
}

function messagePlainText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" && part.text ? part.text : ""))
    .filter(Boolean)
    .join("\n");
}

export function ChatForm({
  model,
  systemMessage,
  systemMessageName,
  chatId,
  initialMessages = [],
  initialTitle = "New Chat",
}: {
  model: Model;
  systemMessage: string;
  systemMessageName: string;
  chatId: string;
  initialMessages?: UIMessage[];
  initialTitle?: string;
}) {
  const [messageText, setMessageText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [firstMessage, setFirstMessage] = useState(() => {
    const firstUser = initialMessages.find((message) => message.role === "user");
    const textPart = firstUser?.parts?.find((part) => part.type === "text");
    return textPart && "text" in textPart ? String(textPart.text) : "";
  });
  const bottomRef = useRef<HTMLDivElement>(null);
  const modelIdRef = useRef(model.id);
  const systemMessageRef = useRef(systemMessage);
  modelIdRef.current = model.id;
  systemMessageRef.current = systemMessage;

  const [transport] = useState(
    () =>
      new DefaultChatTransport({
        body: () => ({
          model: modelIdRef.current,
          systemMessage: systemMessageRef.current,
        }),
      }),
  );

  const { data: title, isLoading: titleLoading } = useNonRefreshingQuery(
    ["title", chatId, firstMessage],
    async () => {
      const res = await fetch("/api/title", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: firstMessage,
          model: model.id,
        }),
      });
      if (!res.ok) {
        return initialTitle || "New Chat";
      }
      const data = await res.json();
      return data.title || initialTitle || "New Chat";
    },
    !!firstMessage && initialTitle === "New Chat",
  );

  const displayTitle = title || initialTitle || "New Chat";

  const chat = useChat({
    id: chatId,
    transport,
    messages: conversationMessages(initialMessages),
  });
  const { messages, sendMessage, status, error, regenerate, stop, setMessages } =
    chat;
  const canCompose = status === "ready" || status === "error";
  const canSend = canCompose && messageText.trim().length > 0;
  const isBusy = status === "submitted" || status === "streaming";

  useEffect(() => {
    // Keep memory store current; disk writes are debounced in the store.
    upsertChatMessages(chatId, messages, {
      modelId: model.id,
      systemMessageName,
    });
  }, [chatId, messages, model.id, systemMessageName]);

  useEffect(() => {
    if (status === "ready" || status === "error") {
      flushMessagesPersistence();
    }
  }, [status]);

  useEffect(() => {
    if (title && title !== "New Chat") {
      updateChat(chatId, { title });
    }
  }, [chatId, title]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  function submitMessage() {
    const cleanMessageText = messageText.trim();
    if (!cleanMessageText || !canCompose) {
      return;
    }
    const userMessageCount = messages.filter(
      (message) => message.role === "user",
    ).length;
    if (userMessageCount === 0) {
      setFirstMessage(cleanMessageText);
    }
    sendMessage({ text: cleanMessageText });
    setMessageText("");
  }

  async function copyMessage(message: UIMessage) {
    const text = messagePlainText(message);
    if (!text || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(message.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === message.id ? null : current));
      }, 1500);
    } catch {
      // Clipboard can be denied; ignore.
    }
  }

  function editLastUserMessage() {
    if (!canCompose) {
      return;
    }
    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === "user") {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex < 0) {
      return;
    }
    const lastUser = messages[lastUserIndex]!;
    setMessageText(messagePlainText(lastUser));
    setMessages(messages.slice(0, lastUserIndex));
  }

  function exportChat() {
    const markdown = chatToMarkdown(
      {
        id: chatId,
        title: displayTitle,
        messages,
        modelId: model.id,
        systemMessageName,
        updatedAt: Date.now(),
      },
      systemMessage,
    );
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${displayTitle.replace(/[^\w\-]+/g, "-").toLowerCase() || "chat"}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className={clsx("flex flex-col overflow-y-auto")}>
        <div className="flex items-center gap-2 px-4 py-2">
          <h2 className={clsx("font-semibold text-lg flex-1")}>
            {displayTitle}
            {titleLoading ? (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                Naming chat…
              </span>
            ) : null}
          </h2>
          {messages.some((message) => message.role === "user") ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={exportChat}
              aria-label="Export chat as markdown"
            >
              <Download className="size-4" />
              Export
            </Button>
          ) : null}
        </div>
        {systemMessage ? (
          <details className="px-4 my-2">
            <summary>
              System Message
              {systemMessageName ? ` (${systemMessageName})` : ""}
            </summary>
            <div className="border w-fit rounded-md p-2 mt-2">
              <Streamdown>{systemMessage}</Streamdown>
            </div>
          </details>
        ) : null}
        {messages.map((message) => {
          if (message.role === "system") {
            return null;
          }

          return (
            <div
              key={message.id}
              className={clsx("group px-4 my-2", {
                "text-right self-end": message.role === "user",
                "text-left": message.role === "assistant",
              })}
            >
              {message.parts.map((part, index) => {
                if (part.type === "text" && part.text) {
                  return (
                    <div
                      key={`${message.id}-${index}`}
                      className={clsx(
                        "relative border w-fit rounded-md p-2",
                        message.role === "user"
                          ? "border-muted-foreground ml-auto"
                          : "border-accent-foreground",
                      )}
                    >
                      <Streamdown isAnimating={status === "streaming"}>
                        {part.text}
                      </Streamdown>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute -top-2 -right-2 size-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                        onClick={() => copyMessage(message)}
                        aria-label="Copy message"
                      >
                        {copiedId === message.id ? (
                          <Check className="size-3" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                      </Button>
                    </div>
                  );
                }
                if (part.type === "data-usage" && part.data) {
                  const data = part.data as {
                    inputTokens?: number;
                    outputTokens?: number;
                    totalTokens?: number;
                    duration?: number;
                  };
                  const contextLength =
                    // OpenRouter API uses snake_case at runtime
                    (model as Model & { context_length?: number })
                      .context_length ??
                    model.contextLength ??
                    0;
                  return (
                    <div
                      key={`${message.id}-usage-${index}`}
                      className={clsx("border w-fit rounded-md p-2 my-2")}
                    >
                      <details>
                        <summary>Usage Data</summary>
                        <div className="flex flex-row flex-wrap justify-between gap-4">
                          <div>Input Tokens: {data.inputTokens}</div>
                          <div>Completion Tokens: {data.outputTokens}</div>
                          <div>Total Tokens: {data.totalTokens}</div>
                          {contextLength > 0 && data.totalTokens != null ? (
                            <div>
                              Used Context Percentage:{" "}
                              {(
                                (data.totalTokens / contextLength) *
                                100
                              ).toFixed(2)}
                              %
                            </div>
                          ) : null}
                          <div>Duration: {data.duration} ms</div>
                        </div>
                      </details>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          );
        })}
        {status === "submitted" && (
          <div className="px-4 text-muted-foreground">Sending…</div>
        )}
        {status === "streaming" && (
          <div className="px-4 text-muted-foreground">Generating response…</div>
        )}
        {error && (
          <div className="px-4 my-2 flex flex-col gap-2 items-start">
            <div className="text-destructive">An error occurred.</div>
            <div className="text-sm text-muted-foreground">{error.message}</div>
            <Button type="button" variant="outline" onClick={() => regenerate()}>
              Retry
            </Button>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <form
        className={clsx(
          "flex flex-col items-stretch gap-2 border border-gray-700 p-2",
        )}
        onSubmit={(e) => {
          e.preventDefault();
          submitMessage();
        }}
      >
        <Textarea
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          onKeyDown={(e) => {
            const isComposing =
              e.nativeEvent.isComposing || e.keyCode === 229;
            if (e.key === "Enter" && !e.shiftKey && !isComposing) {
              e.preventDefault();
              submitMessage();
            }
          }}
          disabled={!canCompose}
          placeholder="Say something… (Enter to send, Shift+Enter for newline)"
          className={clsx("flex-1 min-h-20")}
          aria-label="Chat message"
        />
        <div className="flex justify-end gap-2">
          {messages.some((message) => message.role === "user") && canCompose ? (
            <Button
              type="button"
              variant="ghost"
              onClick={editLastUserMessage}
            >
              Edit last
            </Button>
          ) : null}
          {isBusy ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => stop()}
              aria-label="Stop generating"
            >
              <Square className="size-3 fill-current" />
              Stop
            </Button>
          ) : null}
          <Button type="submit" disabled={!canSend}>
            Send
          </Button>
        </div>
      </form>
    </>
  );
}
