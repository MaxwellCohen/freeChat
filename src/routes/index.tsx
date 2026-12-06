"use client";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import clsx from "clsx";
import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import {
  systemMessageStore,
  currentSystemMessage,
} from "@/lib/system-message-store";
import {
  ensureCurrentChat,
  messagesStore,
  getCurrentChat,
  hydrateMessagesStore,
} from "@/lib/messages-store";
import {
  loadSelectedModelId,
  resolveSelectedModelId,
  saveSelectedModelId,
} from "@/lib/selected-model";
import { useStore } from "@tanstack/react-store";
import { Info } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { loadModels } from "../lib/loadModels";
import { ChatForm } from "@/components/chatForm/chatFrom";
import { SettingsModel } from "../components/settings-model";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/")({
  component: App,
});

function App() {
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const systemMessage = useStore(currentSystemMessage);
  const store = useStore(systemMessageStore);
  // Narrow selectors so streamed message updates don't re-render the page.
  const hydrated = useStore(messagesStore, (s) => s.hydrated);
  const currentChatId = useStore(messagesStore, (s) => s.currentChatId);
  const currentChatTitle = useStore(
    messagesStore,
    (s) => getCurrentChat(s)?.title,
  );
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["models"],
    queryFn: loadModels,
  });

  useEffect(() => {
    hydrateMessagesStore();
  }, []);

  useEffect(() => {
    setSelectedModelId(loadSelectedModelId());
  }, []);

  useEffect(() => {
    if (!data?.length) {
      return;
    }
    const resolved = resolveSelectedModelId(data, selectedModelId);
    if (resolved && resolved !== selectedModelId) {
      setSelectedModelId(resolved);
    }
  }, [data, selectedModelId]);

  useEffect(() => {
    if (!hydrated || !selectedModelId) {
      return;
    }
    ensureCurrentChat(
      selectedModelId ?? "",
      store.currentSystemMessage,
    );
  }, [hydrated, selectedModelId, store.currentSystemMessage]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
        <p className="text-sm text-muted-foreground">Loading free models…</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <p className="text-destructive">Could not load models.</p>
        <button
          type="button"
          className={buttonVariants()}
          onClick={() => refetch()}
          disabled={isFetching}
        >
          {isFetching ? "Retrying…" : "Retry"}
        </button>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <p>No free models are available right now.</p>
        <button
          type="button"
          className={buttonVariants()}
          onClick={() => refetch()}
          disabled={isFetching}
        >
          {isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    );
  }

  const model =
    data.find((entry) => entry.id === selectedModelId) ?? data[0];
  const modelID = model.id;
  // Messages are only read on mount (ChatForm is keyed by chat id).
  const currentChat = currentChatId ? getCurrentChat(messagesStore.state) : null;

  // OpenRouter list endpoint returns snake_case fields at runtime
  const runtimeModel = model as typeof model & {
    context_length?: number;
    architecture?: {
      input_modalities?: string[];
      output_modalities?: string[];
    };
  };

  return (
    <div
      className={clsx(
        "grid grid-cols-1 border border-gray-700 rounded-md grid-rows-[auto_1fr_auto] h-screen",
      )}
    >
      <div
        className={clsx(
          "flex flex-row items-center gap-4 flex-wrap border border-gray-700 p-2",
        )}
      >
        <SidebarTrigger className="shrink-0" />
        <div className="contents">
          <label htmlFor="modelSelect">Model:</label>
          <Select
            onValueChange={(value) => {
              setSelectedModelId(value);
              saveSelectedModelId(value);
            }}
            value={modelID}
          >
            <SelectTrigger id="modelSelect" className="field-sizing-content">
              <SelectValue placeholder="Select a model" />
            </SelectTrigger>
            <SelectContent>
              {data.map((entry) => (
                <SelectItem key={entry.id} value={entry.id}>
                  {entry.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Popover>
          <PopoverTrigger
            className={buttonVariants({
              variant: "ghost",
              size: "icon",
              className: "size-7",
            })}
          >
            <Info className="inline-block w-4 h-4" />
            <span className="sr-only">Model Info</span>
          </PopoverTrigger>
          <PopoverContent className="w-[calc(var(--radix-popper-available-width)*.75)] h-[500px] overflow-auto">
            <div>
              <span className="font-bold">Model ID: </span>
              {model.id}
            </div>
            <div>
              <span className="font-bold">Model Name: </span>
              {model.name}
            </div>
            <div>
              <span className="font-bold">Context: </span>
              {runtimeModel.context_length ?? model.contextLength ?? "Unknown"}
            </div>
            <div>
              <span className="font-bold">Created: </span>
              {new Date(model.created * 1000).toLocaleDateString()}
            </div>
            <div>
              <span className="font-bold">Model Input Modalities: </span>
              {runtimeModel.architecture?.input_modalities?.join(", ") ??
                model.architecture?.inputModalities?.join(", ") ??
                "Unknown"}
            </div>
            <div>
              <span className="font-bold">Model Output Modalities: </span>
              {runtimeModel.architecture?.output_modalities?.join(", ") ??
                model.architecture?.outputModalities?.join(", ") ??
                "Unknown"}
            </div>
            <div>
              {model.description}
              <pre className="max-h-80 overflow-auto">
                {JSON.stringify(model, null, 2)}
              </pre>
            </div>
          </PopoverContent>
        </Popover>
        <SettingsModel />
        {store.currentSystemMessage ? (
          <div className="text-sm text-muted-foreground truncate max-w-48">
            Prompt: {store.currentSystemMessage}
          </div>
        ) : null}
      </div>

      {!hydrated || !currentChat ? (
        <div className="flex flex-col gap-4 p-6">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-full min-h-40 w-full" />
          <p className="text-sm text-muted-foreground">Preparing chat…</p>
        </div>
      ) : (
        <ChatForm
          key={currentChat.id}
          chatId={currentChat.id}
          model={model}
          systemMessage={systemMessage}
          systemMessageName={store.currentSystemMessage}
          initialMessages={currentChat.messages}
          initialTitle={currentChatTitle ?? "New Chat"}
        />
      )}
    </div>
  );
}
