import type { UIMessage } from "ai";
import type { StoredChat } from "./messages-store";

function messageText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" && part.text ? part.text : ""))
    .filter(Boolean)
    .join("\n")
    .trim();
}

/** Serialize a chat to markdown for download or clipboard export. */
export function chatToMarkdown(chat: StoredChat, systemMessage = ""): string {
  const lines: string[] = [`# ${chat.title || "Chat"}`, ""];
  if (systemMessage) {
    lines.push("## System", "", systemMessage, "");
  }
  for (const message of chat.messages) {
    if (message.role === "system") {
      continue;
    }
    const text = messageText(message);
    if (!text) {
      continue;
    }
    const heading =
      message.role === "user"
        ? "User"
        : message.role === "assistant"
          ? "Assistant"
          : message.role;
    lines.push(`## ${heading}`, "", text, "");
  }
  return lines.join("\n").trim() + "\n";
}
