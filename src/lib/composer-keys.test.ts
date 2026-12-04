import { describe, expect, it } from "vitest";
import { shouldSubmitOnEnter } from "./composer-keys";

describe("shouldSubmitOnEnter", () => {
  it("submits on Enter without Shift", () => {
    expect(
      shouldSubmitOnEnter({ key: "Enter", shiftKey: false }),
    ).toBe(true);
  });

  it("does not submit on Shift+Enter", () => {
    expect(
      shouldSubmitOnEnter({ key: "Enter", shiftKey: true }),
    ).toBe(false);
  });

  it("ignores Enter during IME composition", () => {
    expect(
      shouldSubmitOnEnter({
        key: "Enter",
        shiftKey: false,
        nativeEvent: { isComposing: true },
      }),
    ).toBe(false);
    expect(
      shouldSubmitOnEnter({
        key: "Enter",
        shiftKey: false,
        keyCode: 229,
      }),
    ).toBe(false);
  });
});
