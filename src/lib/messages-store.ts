import { Store } from "@tanstack/store";
import type { UIMessage } from "ai";

export type StoredChat = {
  id: string;
  title: string;
  messages: UIMessage[];
  modelId: string;
  systemMessageName: string;
  updatedAt: number;
};

type MessagesStoreState = {
  chats: StoredChat[];
  currentChatId: string | null;
};

const STORAGE_KEY = "freeChat.conversations";

function createChatId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyChat(
  partial: Partial<Omit<StoredChat, "updatedAt">> = {},
): StoredChat {
  return {
    id: partial.id ?? createChatId(),
    title: partial.title ?? "New Chat",
    messages: partial.messages ?? [],
    modelId: partial.modelId ?? "",
    systemMessageName: partial.systemMessageName ?? "",
    updatedAt: Date.now(),
  };
}

function loadFromLocalStorage(): MessagesStoreState {
  if (!globalThis?.localStorage) {
    return { chats: [], currentChatId: null };
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return { chats: [], currentChatId: null };
    }
    const parsed = JSON.parse(saved) as MessagesStoreState;
    if (!parsed || !Array.isArray(parsed.chats)) {
      return { chats: [], currentChatId: null };
    }
    return {
      chats: parsed.chats,
      currentChatId: parsed.currentChatId ?? parsed.chats[0]?.id ?? null,
    };
  } catch {
    return { chats: [], currentChatId: null };
  }
}

function saveToLocalStorage(state: MessagesStoreState) {
  if (!globalThis?.localStorage) {
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

const initial = loadFromLocalStorage();

export const messagesStore = new Store<MessagesStoreState>(initial);

messagesStore.subscribe(() => {
  saveToLocalStorage(messagesStore.state);
});

export function getCurrentChat(
  state: MessagesStoreState = messagesStore.state,
): StoredChat | null {
  if (!state.currentChatId) {
    return null;
  }
  return state.chats.find((chat) => chat.id === state.currentChatId) ?? null;
}

export function ensureCurrentChat(modelId = "", systemMessageName = "") {
  const current = getCurrentChat();
  if (current) {
    return current;
  }
  const chat = createEmptyChat({ modelId, systemMessageName });
  messagesStore.setState((prev) => ({
    chats: [chat, ...prev.chats],
    currentChatId: chat.id,
  }));
  return chat;
}

export function startNewChat(modelId = "", systemMessageName = "") {
  const chat = createEmptyChat({ modelId, systemMessageName });
  messagesStore.setState((prev) => ({
    chats: [chat, ...prev.chats],
    currentChatId: chat.id,
  }));
  return chat;
}

export function selectChat(chatId: string) {
  messagesStore.setState((prev) => {
    if (!prev.chats.some((chat) => chat.id === chatId)) {
      return prev;
    }
    return { ...prev, currentChatId: chatId };
  });
}

export function deleteChat(chatId: string) {
  messagesStore.setState((prev) => {
    const chats = prev.chats.filter((chat) => chat.id !== chatId);
    const currentChatId =
      prev.currentChatId === chatId
        ? (chats[0]?.id ?? null)
        : prev.currentChatId;
    return { chats, currentChatId };
  });
}

export function updateChat(
  chatId: string,
  patch: Partial<Omit<StoredChat, "id">>,
) {
  messagesStore.setState((prev) => ({
    ...prev,
    chats: prev.chats.map((chat) =>
      chat.id === chatId
        ? { ...chat, ...patch, updatedAt: Date.now() }
        : chat,
    ),
  }));
}

export function upsertChatMessages(
  chatId: string,
  messages: UIMessage[],
  extras: Partial<Pick<StoredChat, "modelId" | "systemMessageName" | "title">> = {},
) {
  messagesStore.setState((prev) => {
    const exists = prev.chats.some((chat) => chat.id === chatId);
    if (!exists) {
      const chat = createEmptyChat({
        id: chatId,
        ...extras,
        messages,
        title: extras.title ?? "New Chat",
      });
      return {
        chats: [chat, ...prev.chats],
        currentChatId: prev.currentChatId ?? chatId,
      };
    }
    return {
      ...prev,
      chats: prev.chats.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              ...extras,
              messages,
              updatedAt: Date.now(),
            }
          : chat,
      ),
    };
  });
}
