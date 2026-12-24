import { describe, expect, it } from "vitest";
import { computeSunState, formatSolarHour } from "./sunlightMath";

describe("sunlightMath", () => {
  const bounds = { centerX: 4500, centerY: 5000 };

  it("places midday sun higher and brighter than morning or evening sun", () => {
    const morning = computeSunState("south", 7, bounds, 9000);
    const noon = computeSunState("south", 13, bounds, 9000);
    const evening = computeSunState("south", 19, bounds, 9000);

    expect(noon.position[1]).toBeGreaterThan(morning.position[1]);
    expect(noon.position[1]).toBeGreaterThan(evening.position[1]);
    expect(noon.intensity).toBeGreaterThan(morning.intensity);
    expect(noon.intensity).toBeGreaterThan(evening.intensity);
  });

  it("moves sun horizontally from east to west between morning and afternoon for south-facing", () => {
    const morning = computeSunState("south", 9, bounds, 9000);
    const afternoon = computeSunState("south", 17, bounds, 9000);

    expect(morning.position[0]).toBeGreaterThan(bounds.centerX);
    expect(afternoon.position[0]).toBeLessThan(bounds.centerX);
    expect(morning.position[2]).toBeGreaterThan(bounds.centerY);
  });

  it("rotates sun position when compass facing changes between south and north", () => {
    const south = computeSunState("south", 13, bounds, 9000);
    const north = computeSunState("north", 13, bounds, 9000);

    expect(south.position[2]).toBeGreaterThan(bounds.centerY);
    expect(north.position[2]).toBeLessThan(bounds.centerY);
  });

  it("formats Korean solar hours cleanly", () => {
    expect(formatSolarHour(9)).toBe("오전 9시");
    expect(formatSolarHour(12)).toBe("오후 12시");
    expect(formatSolarHour(15.5)).toBe("오후 3시 30분");
  });
});
