import { describe, expect, it } from "vitest";
import { createApartment84StructureFixture } from "../structure/apartmentSample";
import { createApartment59StructureFixture } from "../structure/koreanTemplates";
import { checkCollisionWithOthers, validateFurnitureInStructure } from "../../utils";
import type { FurnitureItem } from "../../types";
import { planRoomSetPlacement, ROOM_FURNITURE_SETS } from "./roomSets";

describe("roomSets", () => {
  it("places all 3 curated room sets cleanly without wall crossings or overlaps in 84㎡ apartment", () => {
    const structure = createApartment84StructureFixture();
    const accumulated: FurnitureItem[] = [];

    for (const set of ROOM_FURNITURE_SETS) {
      const plan = planRoomSetPlacement(set.id, structure, accumulated);
      expect(plan.placed.length).toBe(set.items.length);
      expect(plan.skippedCount).toBe(0);

      for (const [idx, draft] of plan.placed.entries()) {
        const item: FurnitureItem = { ...draft, id: `${set.id}_${idx}` };
        expect(validateFurnitureInStructure(item, structure).valid).toBe(true);
        expect(checkCollisionWithOthers(item, accumulated, new Set())).toBe(false);
        accumulated.push(item);
      }
    }

    expect(accumulated.length).toBe(11);
  });

  it("places living set cleanly in 59㎡ 3Bay Korean template", () => {
    const structure = createApartment59StructureFixture();
    const plan = planRoomSetPlacement("living-set", structure, []);
    expect(plan.placed.length).toBeGreaterThanOrEqual(3);
    expect(plan.roomName).toContain("거실");
  });
});
