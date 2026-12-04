import { createFileRoute } from "@tanstack/react-router";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import * as Sentry from "@sentry/tanstackstart-react";
import { loadModels } from "../../lib/loadModels";

const DEFAULT_SYSTEM_MESSAGE =
  "You are a helpful assistant. Text can be formatted in markdown.";

const openRouter = createOpenRouter({
  apiKey: process.env.OPEN_ROUTER_API_KEY,
});

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return Sentry.startSpan({ name: "POST /api/chat" }, async () => {
          try {
            let usageData: {
              data: Record<string, unknown>;
            } | undefined;
            const start = Date.now();
            const req = await request.json();
            const { messages, model, systemMessage } = req as {
              messages: UIMessage[];
              model: string;
              systemMessage?: string;
            };

            if (!model || !Array.isArray(messages)) {
              return new Response(
                JSON.stringify({ error: "Invalid request" }),
                {
                  status: 400,
                  headers: { "Content-Type": "application/json" },
                },
              );
            }

            const models = await loadModels();
            const modelData = models?.find((m) => m.id === model);
            if (!modelData) {
              return new Response(
                JSON.stringify({ error: "Unknown or unavailable model" }),
                {
                  status: 400,
                  headers: { "Content-Type": "application/json" },
                },
              );
            }

            // Custom system prompts come from the request body; strip any
            // system role UI messages so they are not duplicated.
            const conversationMessages = messages.filter(
              (message) => message.role !== "system",
            );
            const updatedMessages = convertToModelMessages(conversationMessages);
            const resolvedSystem =
              typeof systemMessage === "string" && systemMessage.trim()
                ? systemMessage.trim()
                : DEFAULT_SYSTEM_MESSAGE;

            const result = streamText({
              model: openRouter.chat(model),
              system: resolvedSystem,
              messages: updatedMessages,
              onStepFinish: ({ usage }) => {
                usageData = {
                  data: { ...usage, duration: Date.now() - start, start },
                };
              },
            });
            const textResponse = result.toUIMessageStreamResponse();

            const addInUsageDataMessage = new ReadableStream({
              async start(controller) {
                try {
                  if (!textResponse.body) {
                    controller.close();
                    return;
                  }
                  // @ts-expect-error ReadableStream is async-iterable in this runtime
                  for await (const chunk of textResponse.body) {
                    controller.enqueue(chunk);
                  }
                  if (usageData) {
                    controller.enqueue(
                      makeSteamObject({ type: "data-usage", ...usageData }),
                    );
                  }
                  controller.close();
                } catch (err) {
                  controller.error(err);
                }
              },
            });
            return new Response(addInUsageDataMessage);
          } catch (error) {
            console.error("Chat API error:", error);
            Sentry.captureException(error);
            return new Response(
              JSON.stringify({ error: "Failed to process chat request" }),
              {
                status: 500,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
        });
      },
    },
  },
});

const encoder = new TextEncoder();
function makeSteamObject(data: unknown) {
  return encoder.encode(`data: ${JSON.stringify(data)}\n\n`);
}
