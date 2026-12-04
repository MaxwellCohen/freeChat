import { describe, expect, it } from "vitest";
import { filterFreeModels } from "./filter-free-models";

describe("filterFreeModels", () => {
  it("keeps models where every price is zero", () => {
    const models = [
      {
        id: "free-a",
        pricing: { prompt: "0", completion: "0", request: "0" },
      },
      {
        id: "paid",
        pricing: { prompt: "0.001", completion: "0.002" },
      },
      {
        id: "mixed",
        pricing: { prompt: "0", completion: "0.001" },
      },
    ];

    expect(filterFreeModels(models).map((model) => model.id)).toEqual([
      "free-a",
    ]);
  });

  it("treats numeric zero prices as free", () => {
    const models = [
      { id: "numeric-free", pricing: { prompt: 0, completion: 0 } },
    ];
    expect(filterFreeModels(models)).toHaveLength(1);
  });

  it("drops models with missing or empty pricing", () => {
    const models = [
      { id: "none" },
      { id: "empty", pricing: {} },
      { id: "blank", pricing: { prompt: "", completion: null } },
    ];
    expect(filterFreeModels(models)).toEqual([]);
  });
});
