"use client";
import { Model } from "@openrouter/sdk/models";
import { createServerFn } from "@tanstack/react-start";
import * as Sentry from "@sentry/tanstackstart-react";
import { filterFreeModels } from "./filter-free-models";

export const loadModels = createServerFn({ method: "GET" }).handler(
  async () => {
    "use server";
    return Sentry.startSpan({ name: "loadModels" }, async () => {
      const url =
        "https://openrouter.ai/api/v1/models?max_price=0&order=latency-low-to-high";
      const options = {
        method: "GET",
        headers: {
          Authorization: `Bearer ${process.env.OPEN_ROUTER_API_KEY}`,
        },
      };
      try {
        const response = await fetch(url, options);
        if (!response.ok) {
          console.error("Failed to load models", response.status);
          return [] as Array<Model>;
        }
        const data = await response.json();
        if (!Array.isArray(data?.data)) {
          return [] as Array<Model>;
        }
        return filterFreeModels(data.data as Array<Model>);
      } catch (error) {
        console.error(error);
        Sentry.captureException(error);
        return [] as Array<Model>;
      }
    });
  },
);
