import { describe, expect, it } from "vitest";
import { validateStructure } from "./geometry";
import {
  createApartment114StructureFixture,
  createApartment59StructureFixture,
  createApartment84TowerStructureFixture,
  createStudio24StructureFixture,
  createTwoRoom46StructureFixture,
} from "./koreanTemplates";

describe("Korean house floorplan templates", () => {
  const cases = [
    { name: "원룸 24㎡", create: createStudio24StructureFixture, minRooms: 2 },
    { name: "투룸 46㎡", create: createTwoRoom46StructureFixture, minRooms: 4 },
    { name: "59㎡ 3Bay", create: createApartment59StructureFixture, minRooms: 6 },
    { name: "84㎡ 타워형", create: createApartment84TowerStructureFixture, minRooms: 5 },
    { name: "114㎡ 4Bay", create: createApartment114StructureFixture, minRooms: 8 },
  ];

  for (const item of cases) {
    it(`${item.name} has zero structure errors and expected closed rooms`, () => {
      const structure = item.create();
      const issues = validateStructure(structure);
      expect(issues).toEqual([]);
      expect(structure.rooms.length).toBeGreaterThanOrEqual(item.minRooms);
      expect(structure.openings.length).toBeGreaterThanOrEqual(3);
    });
  }
});
