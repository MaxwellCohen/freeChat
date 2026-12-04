import type { UIMessage } from "ai";

export type ChatRequestBody = {
  messages: UIMessage[];
  model: string;
  systemMessage?: string;
};

export type TitleRequestBody = {
  message: string;
  model: string;
};

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; status: number };

export function parseChatRequest(input: unknown): ValidationResult<ChatRequestBody> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid request", status: 400 };
  }
  const body = input as Record<string, unknown>;
  const model = body.model;
  const messages = body.messages;
  const systemMessage = body.systemMessage;

  if (typeof model !== "string" || !model.trim()) {
    return { ok: false, error: "Invalid request", status: 400 };
  }
  if (!Array.isArray(messages)) {
    return { ok: false, error: "Invalid request", status: 400 };
  }
  if (
    systemMessage !== undefined &&
    typeof systemMessage !== "string"
  ) {
    return { ok: false, error: "Invalid request", status: 400 };
  }

  return {
    ok: true,
    value: {
      model: model.trim(),
      messages: messages as UIMessage[],
      systemMessage:
        typeof systemMessage === "string" ? systemMessage : undefined,
    },
  };
}

export function parseTitleRequest(
  input: unknown,
): ValidationResult<TitleRequestBody> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid request", status: 400 };
  }
  const body = input as Record<string, unknown>;
  const message = body.message;
  const model = body.model;

  if (typeof message !== "string" || !message.trim()) {
    return { ok: false, error: "Invalid request", status: 400 };
  }
  if (typeof model !== "string" || !model.trim()) {
    return { ok: false, error: "Invalid request", status: 400 };
  }

  return {
    ok: true,
    value: {
      message: message.trim(),
      model: model.trim(),
    },
  };
}

export function findAllowedModel<T extends { id: string }>(
  models: T[] | null | undefined,
  modelId: string,
): T | undefined {
  if (!models?.length) {
    return undefined;
  }
  return models.find((model) => model.id === modelId);
}
