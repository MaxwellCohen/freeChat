import { useEffect, useMemo, useState } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
} from "@/components/ui/sidebar";
import {
  systemMessageStore,
} from "@/lib/system-message-store";
import {
  deleteChat,
  hydrateMessagesStore,
  messagesStore,
  selectChatSummaries,
  selectChat,
  startNewChat,
} from "@/lib/messages-store";
import { useStore } from "@tanstack/react-store";
import { loadSelectedModelId } from "@/lib/selected-model";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import clsx from "clsx";
import { MessageSquarePlus, Trash2 } from "lucide-react";
import { useConfirm } from "./ui/confirm";

export function AppSidebar() {
  const systemMessageStoreState = useStore(systemMessageStore);
  const chats = useStore(messagesStore, selectChatSummaries);
  const hydrated = useStore(messagesStore, (s) => s.hydrated);
  const currentChatId = useStore(messagesStore, (s) => s.currentChatId);
  const confirm = useConfirm();
  const [query, setQuery] = useState("");

  useEffect(() => {
    hydrateMessagesStore();
  }, []);

  const filteredChats = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return chats;
    }
    return chats.filter((chat) =>
      chat.title.toLowerCase().includes(needle),
    );
  }, [chats, query]);

  return (
    <Sidebar>
      <SidebarHeader className="p-2 gap-2">
        <Button
          variant="outline"
          className="w-full justify-start gap-2"
          onClick={() =>
            startNewChat(
              loadSelectedModelId() ?? "",
              systemMessageStoreState.currentSystemMessage,
            )
          }
        >
          <MessageSquarePlus className="size-4" />
          New Chat
        </Button>
        {hydrated && chats.length > 0 ? (
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats…"
            aria-label="Search chats"
          />
        ) : null}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Chats</SidebarGroupLabel>
          {!hydrated ? (
            <p className="px-2 text-sm text-muted-foreground">Loading chats…</p>
          ) : filteredChats.length === 0 ? (
            <p className="px-2 text-sm text-muted-foreground">
              {query.trim()
                ? "No chats match your search."
                : "No saved chats yet."}
            </p>
          ) : (
            filteredChats.map((chat) => (
              <div
                key={chat.id}
                className="flex w-full items-center overflow-hidden mt-1"
              >
                <Button
                  variant="ghost"
                  className={clsx("justify-start flex-1 truncate", {
                    "bg-accent": chat.id === currentChatId,
                  })}
                  onClick={() => selectChat(chat.id)}
                  title={chat.title}
                >
                  {chat.title}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  onClick={async () => {
                    const ok = await confirm({
                      title: "Delete chat",
                      description: (
                        <span>
                          Are you sure you want to delete “{chat.title}”?
                        </span>
                      ),
                      confirmText: "Delete",
                      cancelText: "Cancel",
                      destructive: true,
                    });
                    if (!ok) return;
                    deleteChat(chat.id);
                  }}
                  title={`Delete ${chat.title}`}
                >
                  <Trash2 className="text-destructive" />
                  <span className="sr-only">Delete</span>
                </Button>
              </div>
            ))
          )}
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Saved System Messages</SidebarGroupLabel>
          <Button
            variant="ghost"
            className={clsx("justify-start", {
              "bg-accent": !systemMessageStoreState.currentSystemMessage,
            })}
            onClick={() => {
              systemMessageStore.setState(() => ({
                currentSystemMessage: "",
                savedSystemMessages:
                  systemMessageStoreState.savedSystemMessages,
              }));
            }}
          >
            No Special System Message
          </Button>
          {systemMessageStoreState.savedSystemMessages.map((systemMessage) => (
            <div
              key={systemMessage.name}
              className="flex w-full items-center overflow-hidden mt-2"
            >
              <Button
                variant="ghost"
                className={clsx("justify-start flex-1 truncate", {
                  "bg-accent":
                    systemMessage.name ===
                    systemMessageStoreState.currentSystemMessage,
                })}
                onClick={() => {
                  systemMessageStore.setState(() => ({
                    currentSystemMessage: systemMessage.name,
                    savedSystemMessages:
                      systemMessageStoreState.savedSystemMessages,
                  }));
                }}
                title={systemMessage.name}
              >
                {systemMessage.name}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-6"
                onClick={async () => {
                  const ok = await confirm({
                    title: "Delete system message",
                    description: (
                      <span>
                        Are you sure you want to delete “{systemMessage.name}”?
                      </span>
                    ),
                    confirmText: "Delete",
                    cancelText: "Cancel",
                    destructive: true,
                  });
                  if (!ok) return;
                  systemMessageStore.setState(() => ({
                    currentSystemMessage:
                      systemMessageStoreState.currentSystemMessage ===
                      systemMessage.name
                        ? ""
                        : systemMessageStoreState.currentSystemMessage,
                    savedSystemMessages:
                      systemMessageStoreState.savedSystemMessages.filter(
                        (sm) => sm.name !== systemMessage.name,
                      ),
                  }));
                }}
                title={`Delete ${systemMessage.name}`}
              >
                <Trash2 className="text-destructive" />
                <span className="sr-only">Delete</span>
              </Button>
            </div>
          ))}
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter />
    </Sidebar>
  );
}
