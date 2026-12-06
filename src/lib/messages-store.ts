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

export type MessagesStoreState = {
  chats: StoredChat[];
  currentChatId: string | null;
  /** False until client-side localStorage has been read. */
  hydrated: boolean;
};

export const STORAGE_KEY = "freeChat.conversations";
const PERSIST_DEBOUNCE_MS = 500;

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

export function loadFromLocalStorage(
  storage: Pick<Storage, "getItem"> | null | undefined = globalThis?.localStorage,
): Omit<MessagesStoreState, "hydrated"> {
  if (!storage) {
    return { chats: [], currentChatId: null };
  }
  try {
    const saved = storage.getItem(STORAGE_KEY);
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

export function saveToLocalStorage(
  state: Omit<MessagesStoreState, "hydrated">,
  storage: Pick<Storage, "setItem"> | null | undefined = globalThis?.localStorage,
): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        chats: state.chats,
        currentChatId: state.currentChatId,
      }),
    );
    return true;
  } catch {
    // Quota exceeded, private mode, or blocked storage should not crash the app.
    return false;
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let pagehideBound = false;

function schedulePersist() {
  if (!messagesStore.state.hydrated) {
    return;
  }
  if (persistTimer) {
    clearTimeout(persistTimer);
  }
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushMessagesPersistence();
  }, PERSIST_DEBOUNCE_MS);
}

/** Immediately write the current store to localStorage (no-op until hydrated). */
export function flushMessagesPersistence(): boolean {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (!messagesStore.state.hydrated) {
    return false;
  }
  const { chats, currentChatId } = messagesStore.state;
  return saveToLocalStorage({ chats, currentChatId });
}

function bindPagehideFlush() {
  if (pagehideBound || typeof window === "undefined") {
    return;
  }
  pagehideBound = true;
  window.addEventListener("pagehide", () => {
    flushMessagesPersistence();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushMessagesPersistence();
    }
  });
}

/** Start empty on server and first client paint; hydrate after mount. */
export const messagesStore = new Store<MessagesStoreState>({
  chats: [],
  currentChatId: null,
  hydrated: false,
});

messagesStore.subscribe(() => {
  schedulePersist();
});

/** Load chats from localStorage once on the client. Safe to call repeatedly. */
export function hydrateMessagesStore() {
  if (messagesStore.state.hydrated) {
    return;
  }
  const loaded = loadFromLocalStorage();
  messagesStore.setState({
    ...loaded,
    hydrated: true,
  });
  bindPagehideFlush();
  // Persist immediately so a freshly hydrated empty state is intentional.
  flushMessagesPersistence();
}

export type ChatSummary = Pick<StoredChat, "id" | "title">;

let lastSummaries: ChatSummary[] = [];

/** Stable id/title list: same reference until a chat is added, removed, reordered or renamed. */
export function selectChatSummaries(state: MessagesStoreState): ChatSummary[] {
  const { chats } = state;
  if (
    chats.length === lastSummaries.length &&
    chats.every(
      (chat, i) =>
        chat.id === lastSummaries[i]!.id && chat.title === lastSummaries[i]!.title,
    )
  ) {
    return lastSummaries;
  }
  lastSummaries = chats.map(({ id, title }) => ({ id, title }));
  return lastSummaries;
}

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
    ...prev,
    chats: [chat, ...prev.chats],
    currentChatId: chat.id,
  }));
  return chat;
}

export function startNewChat(modelId = "", systemMessageName = "") {
  // Drop trailing empty drafts so "New Chat" does not pile up blanks.
  const chat = createEmptyChat({ modelId, systemMessageName });
  messagesStore.setState((prev) => {
    const pruned = prev.chats.filter((existing) => {
      const hasUserContent = existing.messages.some(
        (message) => message.role === "user",
      );
      return hasUserContent || existing.id === prev.currentChatId;
    });
    const withoutCurrentEmpty = pruned.filter((existing) => {
      if (existing.id !== prev.currentChatId) {
        return true;
      }
      return existing.messages.some((message) => message.role === "user");
    });
    return {
      ...prev,
      chats: [chat, ...withoutCurrentEmpty],
      currentChatId: chat.id,
    };
  });
  flushMessagesPersistence();
  return chat;
}

export function selectChat(chatId: string) {
  messagesStore.setState((prev) => {
    if (!prev.chats.some((chat) => chat.id === chatId)) {
      return prev;
    }
    return { ...prev, currentChatId: chatId };
  });
  flushMessagesPersistence();
}

export function deleteChat(chatId: string) {
  messagesStore.setState((prev) => {
    const chats = prev.chats.filter((chat) => chat.id !== chatId);
    const currentChatId =
      prev.currentChatId === chatId
        ? (chats[0]?.id ?? null)
        : prev.currentChatId;
    return { ...prev, chats, currentChatId };
  });
  flushMessagesPersistence();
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
  extras: Partial<
    Pick<StoredChat, "modelId" | "systemMessageName" | "title">
  > = {},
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
        ...prev,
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
