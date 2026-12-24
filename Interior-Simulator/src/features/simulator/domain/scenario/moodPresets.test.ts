import { describe, expect, it } from "vitest";
import {
  detectActiveMoodPresetId,
  INTERIOR_MOOD_PRESETS,
} from "./moodPresets";

describe("moodPresets", () => {
  it("provides unique valid hex colors for all 4 surfaces per preset", () => {
    const ids = new Set(INTERIOR_MOOD_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(INTERIOR_MOOD_PRESETS.length);
    for (const preset of INTERIOR_MOOD_PRESETS) {
      expect(preset.colors.wall).toMatch(/^#[0-9a-f]{6}$/i);
      expect(preset.colors.floor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(preset.colors.door).toMatch(/^#[0-9a-f]{6}$/i);
      expect(preset.colors.window).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("detects matching preset id from scenario material assignments", () => {
    const modern = INTERIOR_MOOD_PRESETS.find((p) => p.id === "modern-gray")!;
    expect(
      detectActiveMoodPresetId([
        { id: "m1", targetId: "all-walls", surface: "wall", color: modern.colors.wall },
        { id: "m2", targetId: "all-floors", surface: "floor", color: modern.colors.floor },
      ])
    ).toBe("modern-gray");

    expect(
      detectActiveMoodPresetId([
        { id: "m1", targetId: "all-walls", surface: "wall", color: "#123456" },
        { id: "m2", targetId: "all-floors", surface: "floor", color: "#654321" },
      ])
    ).toBeNull();
  });
});
