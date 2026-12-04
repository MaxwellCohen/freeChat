import { describe, expect, it } from "vitest";
import { resolveSelectedModelId } from "./selected-model";

describe("resolveSelectedModelId", () => {
  const models = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("keeps a preferred id when it is still available", () => {
    expect(resolveSelectedModelId(models, "b")).toBe("b");
  });

  it("falls back to the first model when preferred is missing", () => {
    expect(resolveSelectedModelId(models, "gone")).toBe("a");
    expect(resolveSelectedModelId(models, null)).toBe("a");
  });

  it("returns an empty string when there are no models", () => {
    expect(resolveSelectedModelId([], "a")).toBe("");
  });
});
