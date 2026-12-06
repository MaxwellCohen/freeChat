import { describe, expect, it } from "vitest";
import {
  findAllowedModel,
  parseChatRequest,
  parseTitleRequest,
} from "./api-validation";

describe("parseChatRequest", () => {
  it("accepts a valid chat body", () => {
    const result = parseChatRequest({
      model: "free/model",
      messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "hi" }] }],
      systemMessage: "Be brief",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.model).toBe("free/model");
      expect(result.value.systemMessage).toBe("Be brief");
      expect(result.value.messages).toHaveLength(1);
    }
  });

  it("rejects missing model or messages", () => {
    expect(parseChatRequest({ messages: [] }).ok).toBe(false);
    expect(parseChatRequest({ model: "x" }).ok).toBe(false);
    expect(parseChatRequest(null).ok).toBe(false);
    // Malformed JSON bodies reach the parser as undefined.
    expect(parseChatRequest(undefined)).toMatchObject({ ok: false, status: 400 });
    expect(parseChatRequest({ model: " ", messages: [] }).ok).toBe(false);
  });

  it("rejects non-string systemMessage", () => {
    const result = parseChatRequest({
      model: "free/model",
      messages: [],
      systemMessage: 12,
    });
    expect(result.ok).toBe(false);
  });
});

describe("parseTitleRequest", () => {
  it("accepts a valid title body", () => {
    const result = parseTitleRequest({
      message: "How do I use Tailwind?",
      model: "free/model",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.message).toBe("How do I use Tailwind?");
      expect(result.value.model).toBe("free/model");
    }
  });

  it("rejects missing fields", () => {
    expect(parseTitleRequest({ message: "hi" }).ok).toBe(false);
    expect(parseTitleRequest({ model: "x" }).ok).toBe(false);
    expect(parseTitleRequest(undefined)).toMatchObject({ ok: false, status: 400 });
    expect(parseTitleRequest({ message: "  ", model: "x" }).ok).toBe(false);
  });
});

describe("findAllowedModel", () => {
  const models = [{ id: "a" }, { id: "b" }];

  it("finds a model from the free list", () => {
    expect(findAllowedModel(models, "b")?.id).toBe("b");
  });

  it("returns undefined for unknown or empty lists", () => {
    expect(findAllowedModel(models, "missing")).toBeUndefined();
    expect(findAllowedModel([], "a")).toBeUndefined();
    expect(findAllowedModel(undefined, "a")).toBeUndefined();
  });
});
