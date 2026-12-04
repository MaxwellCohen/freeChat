import { beforeEach, describe, expect, it } from "vitest";
import {
  createEmptyChat,
  deleteChat,
  getCurrentChat,
  messagesStore,
  selectChat,
  startNewChat,
  updateChat,
  upsertChatMessages,
} from "./messages-store";

describe("messages store helpers", () => {
  beforeEach(() => {
    messagesStore.setState({ chats: [], currentChatId: null });
    if (globalThis.localStorage) {
      localStorage.removeItem("freeChat.conversations");
    }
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

    const second = startNewChat("model-b");
    expect(messagesStore.state.chats).toHaveLength(2);
    expect(messagesStore.state.currentChatId).toBe(second.id);

    selectChat(first.id);
    expect(getCurrentChat()?.id).toBe(first.id);

    updateChat(first.id, { title: "Renamed" });
    expect(getCurrentChat()?.title).toBe("Renamed");

    upsertChatMessages(first.id, [
      {
        id: "u1",
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);
    expect(getCurrentChat()?.messages).toHaveLength(1);

    deleteChat(first.id);
    expect(messagesStore.state.chats.map((chat) => chat.id)).toEqual([
      second.id,
    ]);
    expect(messagesStore.state.currentChatId).toBe(second.id);
  });
});
