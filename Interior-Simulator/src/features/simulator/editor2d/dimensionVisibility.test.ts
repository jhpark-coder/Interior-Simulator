import { describe, expect, it } from "vitest";
import { shouldShowWallDimension } from "./dimensionVisibility";

describe("shouldShowWallDimension", () => {
  it("always shows dimension for the selected wall regardless of zoom", () => {
    expect(
      shouldShowWallDimension({
        lengthMm: 900,
        scale: 0.02,
        kind: "interior",
        selected: true,
      })
    ).toBe(true);
  });

  it("hides interior wall pills in zoomed-out Split view while keeping long exterior walls", () => {
    // 38% Split view on 84㎡ (scale ≈ 0.038 px/mm)
    expect(
      shouldShowWallDimension({
        lengthMm: 2700,
        scale: 0.038,
        kind: "interior",
        selected: false,
      })
    ).toBe(false);

    expect(
      shouldShowWallDimension({
        lengthMm: 4500,
        scale: 0.038,
        kind: "exterior",
        selected: false,
      })
    ).toBe(true);
  });

  it("shows interior wall pills once zoomed in closely", () => {
    expect(
      shouldShowWallDimension({
        lengthMm: 2700,
        scale: 0.08,
        kind: "interior",
        selected: false,
      })
    ).toBe(true);
  });
});
