import { createFileRoute } from "@tanstack/react-router";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText } from "ai";
import * as Sentry from "@sentry/tanstackstart-react";
import { loadModels } from "../../lib/loadModels";
import {
  findAllowedModel,
  parseTitleRequest,
} from "../../lib/api-validation";

const openRouter = createOpenRouter({
  apiKey: process.env.OPEN_ROUTER_API_KEY,
});

export const Route = createFileRoute("/api/title")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return Sentry.startSpan({ name: "POST /api/title" }, async () => {
          try {
            const req = await request.json().catch(() => undefined);
            const parsed = parseTitleRequest(req);
            if (!parsed.ok) {
              return new Response(JSON.stringify({ error: parsed.error }), {
                status: parsed.status,
                headers: { "Content-Type": "application/json" },
              });
            }
            const { message, model } = parsed.value;

            const models = await loadModels();
            const modelData = findAllowedModel(models, model);
            if (!modelData) {
              return new Response(
                JSON.stringify({ error: "Unknown or unavailable model" }),
                {
                  status: 400,
                  headers: { "Content-Type": "application/json" },
                },
              );
            }

            const prompt = `Generate a concise chat title (4-8 words) based on this first user message. Avoid quotes and punctuation beyond letters and spaces. Title:
${message}`;

            const { text } = await generateText({
              model: openRouter.chat(model),
              prompt,
            });

            const title = text.trim().replace(/["'`]/g, "").slice(0, 80);
            return new Response(JSON.stringify({ title }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          } catch (error) {
            Sentry.captureException(error);
            return new Response(
              JSON.stringify({ error: "Failed to generate title" }),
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
