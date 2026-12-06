/** Minimal pricing shape from the OpenRouter models API. */
export type PricedModel = {
  id: string;
  pricing?: Record<string, string | number | null | undefined>;
};

/**
 * Keep only models where every listed price is free (0).
 * OpenRouter free models typically set all pricing fields to "0".
 */
export function filterFreeModels<T extends PricedModel>(models: T[]): T[] {
  return models.filter((model) => {
    if (!model.pricing || typeof model.pricing !== "object") {
      return false;
    }
    const prices = Object.values(model.pricing).filter(
      (value) => value !== null && value !== undefined && value !== "",
    );
    if (prices.length === 0) {
      return false;
    }
    return prices.every((value) => Number(value) === 0);
  });
}
