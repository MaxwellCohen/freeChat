import { describe, expect, it } from "vitest";
import { chatToMarkdown } from "./chat-export";
import { createEmptyChat } from "./messages-store";

describe("chatToMarkdown", () => {
  it("exports title, system prompt, and conversation turns", () => {
    const chat = createEmptyChat({
      title: "Tailwind Tips",
      messages: [
        {
          id: "u1",
          role: "user",
          parts: [{ type: "text", text: "How do I center a div?" }],
        },
        {
          id: "a1",
          role: "assistant",
          parts: [{ type: "text", text: "Use flex and items-center." }],
        },
      ],
    });

    const markdown = chatToMarkdown(chat, "You are a Tailwind expert.");
    expect(markdown).toContain("# Tailwind Tips");
    expect(markdown).toContain("## System");
    expect(markdown).toContain("You are a Tailwind expert.");
    expect(markdown).toContain("## User");
    expect(markdown).toContain("How do I center a div?");
    expect(markdown).toContain("## Assistant");
    expect(markdown).toContain("Use flex and items-center.");
  });
});
