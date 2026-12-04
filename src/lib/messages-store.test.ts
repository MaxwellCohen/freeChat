import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEmptyChat,
  deleteChat,
  flushMessagesPersistence,
  getCurrentChat,
  hydrateMessagesStore,
  loadFromLocalStorage,
  messagesStore,
  saveToLocalStorage,
  selectChat,
  startNewChat,
  STORAGE_KEY,
  updateChat,
  upsertChatMessages,
} from "./messages-store";

describe("messages store helpers", () => {
  beforeEach(() => {
    messagesStore.setState({
      chats: [],
      currentChatId: null,
      hydrated: true,
    });
    if (globalThis.localStorage) {
      localStorage.removeItem(STORAGE_KEY);
    }
  });

  afterEach(() => {
    flushMessagesPersistence();
  });

  it("creates empty chats with defaults", () => {
    const chat = createEmptyChat({ modelId: "m1" });
    expect(chat.title).toBe("New Chat");
    expect(chat.modelId).toBe("m1");
    expect(chat.messages).toEqual([]);
    expect(chat.id).toBeTruthy();
  });

  it("starts, selects, updates, and deletes chats", () => {
    const first = startNewChat("model-a", "Tailwind");
    expect(getCurrentChat()?.id).toBe(first.id);

    upsertChatMessages(first.id, [
      {
        id: "u1",
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const second = startNewChat("model-b");
    expect(messagesStore.state.chats).toHaveLength(2);
    expect(messagesStore.state.currentChatId).toBe(second.id);

    selectChat(first.id);
    expect(getCurrentChat()?.id).toBe(first.id);

    updateChat(first.id, { title: "Renamed" });
    expect(getCurrentChat()?.title).toBe("Renamed");

    deleteChat(first.id);
    expect(messagesStore.state.chats.map((chat) => chat.id)).toEqual([
      second.id,
    ]);
    expect(messagesStore.state.currentChatId).toBe(second.id);
  });

  it("prunes empty drafts when starting a new chat", () => {
    const empty = startNewChat("model-a");
    const next = startNewChat("model-b");
    expect(messagesStore.state.chats.map((chat) => chat.id)).toEqual([next.id]);
    expect(messagesStore.state.chats.find((chat) => chat.id === empty.id)).toBeUndefined();
  });
});

describe("messages store localStorage safety", () => {
  it("loadFromLocalStorage returns empty state when getItem throws", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadFromLocalStorage(storage)).toEqual({
      chats: [],
      currentChatId: null,
    });
  });

  it("saveToLocalStorage returns false when setItem throws", () => {
    const storage = {
      setItem: () => {
        throw new DOMException("QuotaExceededError");
      },
    };
    expect(
      saveToLocalStorage(
        { chats: [createEmptyChat({ id: "1" })], currentChatId: "1" },
        storage,
      ),
    ).toBe(false);
  });

  it("hydrateMessagesStore loads saved chats once", () => {
    const chat = createEmptyChat({
      id: "saved",
      title: "Saved",
      messages: [
        {
          id: "u1",
          role: "user",
          parts: [{ type: "text", text: "hi" }],
        },
      ],
    });
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    };
    saveToLocalStorage(
      { chats: [chat], currentChatId: chat.id },
      storage,
    );

    const original = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: storage,
    });

    messagesStore.setState({
      chats: [],
      currentChatId: null,
      hydrated: false,
    });
    hydrateMessagesStore();
    expect(messagesStore.state.hydrated).toBe(true);
    expect(messagesStore.state.chats[0]?.id).toBe("saved");

    // Second call is a no-op.
    messagesStore.setState((prev) => ({
      ...prev,
      chats: [],
    }));
    hydrateMessagesStore();
    expect(messagesStore.state.chats).toEqual([]);

    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: original,
    });
  });

  it("flushMessagesPersistence does not throw when storage is broken", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: vi.fn(),
    };
    const original = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: storage,
    });

    messagesStore.setState({
      chats: [createEmptyChat({ id: "x" })],
      currentChatId: "x",
      hydrated: true,
    });
    expect(() => flushMessagesPersistence()).not.toThrow();
    expect(flushMessagesPersistence()).toBe(false);

    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: original,
    });
  });

  it("debounces persistence until flush or timer fires", () => {
    vi.useFakeTimers();
    const setItem = vi.fn();
    const storage = {
      getItem: () => null,
      setItem,
      removeItem: vi.fn(),
    };
    const original = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: storage,
    });

    messagesStore.setState({
      chats: [],
      currentChatId: null,
      hydrated: true,
    });
    setItem.mockClear();

    messagesStore.setState({
      chats: [createEmptyChat({ id: "debounced" })],
      currentChatId: "debounced",
      hydrated: true,
    });
    expect(setItem).not.toHaveBeenCalled();

    vi.advanceTimersByTime(500);
    expect(setItem).toHaveBeenCalledTimes(1);

    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: original,
    });
    vi.useRealTimers();
  });
});
