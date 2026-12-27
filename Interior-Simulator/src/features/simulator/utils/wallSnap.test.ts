import { describe, expect, it } from "vitest";
import { createApartment84StructureFixture } from "../domain/structure/apartmentSample";
import type { FurnitureItem } from "../types";
import { computeDistanceGuides, snapFurnitureToNearestWall } from "./wallSnap";

describe("wallSnap & distanceGuides", () => {
  it("snaps furniture flush against the nearest wall and aligns rotation when within threshold", () => {
    const structure = createApartment84StructureFixture();
    // Place sofa near the right exterior wall (x = 9000, thickness = 200 -> inner face at 8900)
    // center.x = 7350 + 1000 = 8350, dist = 650, gap = 650 - 100 - 450 = 100mm
    const draft = {
      x: 7350,
      y: 7200,
      width: 2000,
      depth: 900,
      rotation: 85,
    };
    const snapped = snapFurnitureToNearestWall(draft, structure, 300, true);
    expect(snapped.snappedWallId).not.toBeNull();
    // Right wall normal points left (-1, 0), so rotation aligns to 90° (facing left into room)
    expect(snapped.rotation).toBe(90);
  });

  it("does not snap when furniture is far from any wall", () => {
    const structure = createApartment84StructureFixture();
    const draft = {
      x: 5200,
      y: 7400,
      width: 1000,
      depth: 600,
      rotation: 15,
    };
    const snapped = snapFurnitureToNearestWall(draft, structure, 180, true);
    expect(snapped.snappedWallId).toBeNull();
    expect(snapped.x).toBe(5200);
    expect(snapped.y).toBe(7400);
    expect(snapped.rotation).toBe(15);
  });

  it("computes cardinal distance guides to surrounding walls and neighboring furniture", () => {
    const structure = createApartment84StructureFixture();
    const sofa: FurnitureItem = {
      id: "sofa-1",
      type: "sofa",
      category: "furniture",
      name: "3인 소파",
      x: 5000,
      y: 7800,
      width: 2000,
      depth: 900,
      height: 850,
      rotation: 0,
      zIndex: 0,
      locked: false,
    };
    const table: FurnitureItem = {
      id: "table-1",
      type: "coffee-table",
      category: "furniture",
      name: "커피테이블",
      x: 5400,
      y: 6700,
      width: 1100,
      depth: 550,
      height: 400,
      rotation: 0,
      zIndex: 0,
      locked: false,
    };

    const guides = computeDistanceGuides(sofa, structure, [sofa, table]);
    expect(guides.length).toBeGreaterThanOrEqual(3);
    const upGuide = guides.find((g) => g.direction === "up");
    expect(upGuide).toBeDefined();
    expect(upGuide?.targetKind).toBe("furniture");
    // sofa minY = 7800, table maxY = 6700 + 550 = 7250 -> 550mm gap
    expect(upGuide?.distanceMm).toBe(550);
  });
});
