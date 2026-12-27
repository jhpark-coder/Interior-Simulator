import { describe, expect, it } from "vitest";
import {
  FLOOR_PATTERN_OPTIONS,
  getFloorPatternOption,
  getFloorPatternTexture,
} from "./floorTextures";

describe("floorTextures", () => {
  it("provides 4 curated floor patterns with valid roughness values", () => {
    expect(FLOOR_PATTERN_OPTIONS).toHaveLength(4);
    for (const option of FLOOR_PATTERN_OPTIONS) {
      expect(option.roughness).toBeGreaterThan(0);
      expect(option.roughness).toBeLessThanOrEqual(1);
    }
    expect(getFloorPatternOption("porcelain-tile").roughness).toBeLessThan(
      getFloorPatternOption("wood-plank").roughness
    );
  });

  it("returns null texture for solid pattern", () => {
    expect(getFloorPatternTexture("solid")).toBeNull();
  });
});
