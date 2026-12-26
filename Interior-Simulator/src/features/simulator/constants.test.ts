import { describe, expect, it } from "vitest";
import { FURNITURE_CATALOG, ITEM_CATALOG, searchItems } from "./constants";
import { inferCategoryFromType } from "./utils/category";
import { FurnitureTypeSchema } from "./utils/zodSchemas";

describe("expanded ITEM_CATALOG", () => {
  it("contains at least 160 unique items with valid dimensions, colors, and schemas", () => {
    expect(ITEM_CATALOG.length).toBeGreaterThanOrEqual(160);
    const ids = new Set<string>();
    for (const item of ITEM_CATALOG) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      expect(item.width).toBeGreaterThan(0);
      expect(item.depth).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
      if (item.defaultColor) {
        expect(item.defaultColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
      expect(FurnitureTypeSchema.safeParse(item.type).success).toBe(true);
      expect(FURNITURE_CATALOG[item.type]).toBeDefined();
      expect(inferCategoryFromType(item.type)).toBeDefined();
    }
  });

  it("provides multiple style/size variants per major furniture type", () => {
    expect(searchItems("소파").length).toBeGreaterThanOrEqual(10);
    expect(searchItems("침대").length).toBeGreaterThanOrEqual(10);
    expect(searchItems("책상").length).toBeGreaterThanOrEqual(8);
    expect(searchItems("책장").length).toBeGreaterThanOrEqual(4);
    expect(searchItems("TV장").length).toBeGreaterThanOrEqual(5);
    expect(searchItems("화분").length).toBeGreaterThanOrEqual(4);
    expect(searchItems("러그").length).toBeGreaterThanOrEqual(4);
  });

  it("finds newly added Korean living, hobby, and appliance items via searchItems", () => {
    expect(searchItems("카우치").length).toBeGreaterThanOrEqual(2);
    expect(searchItems("리클라이너").length).toBeGreaterThanOrEqual(1);
    expect(searchItems("전신거울").length).toBeGreaterThanOrEqual(2);
    expect(searchItems("김치냉장고").length).toBeGreaterThanOrEqual(1);
    expect(searchItems("스타일러").length).toBeGreaterThanOrEqual(1);
    expect(searchItems("피아노").length).toBeGreaterThanOrEqual(2);
    expect(searchItems("러닝머신").length).toBeGreaterThanOrEqual(1);
    expect(searchItems("캣타워").length).toBeGreaterThanOrEqual(1);
  });
});
