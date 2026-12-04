"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, UIMessage } from "ai";
import { Streamdown } from "streamdown";
import { Square } from "lucide-react";

import { Model } from "@openrouter/sdk/models/model";
import { useNonRefreshingQuery } from "@/hooks/useNonRefreshingQuery";
import { upsertChatMessages, updateChat } from "@/lib/messages-store";

function buildInitialMessages(systemMessage: string, stored: UIMessage[]) {
  const withoutSystem = stored.filter((message) => message.role !== "system");
  if (!systemMessage) {
    return withoutSystem.length > 0 ? withoutSystem : undefined;
  }
  const systemUiMessage = {
    id: "system",
    role: "system" as const,
    parts: [{ type: "text" as const, text: systemMessage }],
  } as UIMessage;
  return [systemUiMessage, ...withoutSystem];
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
    messages: buildInitialMessages(systemMessage, initialMessages),
  });
  const { messages, sendMessage, status, error, regenerate, stop } = chat;
  const canCompose = status === "ready" || status === "error";
  const canSend = canCompose && messageText.trim().length > 0;
  const isBusy = status === "submitted" || status === "streaming";

  useEffect(() => {
    upsertChatMessages(chatId, messages, {
      modelId: model.id,
      systemMessageName,
    });
  }, [chatId, messages, model.id, systemMessageName]);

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

  return (
    <>
      <div className={clsx("flex flex-col overflow-y-auto")}>
        <h2 className={clsx("px-4 py-2 font-semibold text-lg")}>
          {displayTitle}
          {titleLoading ? (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              Naming chat…
            </span>
          ) : null}
        </h2>
        {messages.map((message) => {
          if (message.role === "system") {
            return (
              <details key={message.id} className="px-4 my-2">
                <summary>System Message</summary>
                {message.parts.map((part, index) => {
                  if (part.type === "text" && part.text) {
                    return (
                      <div
                        key={`${message.id}-${index}`}
                        className={clsx("border w-fit rounded-md p-2")}
                      >
                        <Streamdown isAnimating={status === "streaming"}>
                          {part.text}
                        </Streamdown>
                      </div>
                    );
                  }
                  return null;
                })}
              </details>
            );
          }

          return (
            <div
              key={message.id}
              className={clsx("px-4 my-2", {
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
                        "border w-fit rounded-md p-2",
                        message.role === "user"
                          ? "border-muted-foreground ml-auto"
                          : "border-accent-foreground",
                      )}
                    >
                      <Streamdown isAnimating={status === "streaming"}>
                        {part.text}
                      </Streamdown>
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
            if (e.key === "Enter" && !e.shiftKey) {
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
