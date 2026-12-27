import { describe, expect, it } from "vitest";
import { createApartment84StructureFixture } from "../domain/structure/apartmentSample";
import type { FurnitureItem } from "../types";
import { buildReportFileName, computeReportSummary } from "./snapshotReport";

describe("snapshotReport", () => {
  it("computes total area, pyeong, room breakdown, and grouped furniture counts", () => {
    const structure = createApartment84StructureFixture();
    const furniture: FurnitureItem[] = [
      {
        id: "f1",
        type: "sofa",
        category: "furniture",
        name: "3인 소파",
        x: 5000,
        y: 7000,
        width: 2000,
        depth: 950,
        height: 850,
        rotation: 0,
        zIndex: 0,
        locked: false,
      },
      {
        id: "f2",
        type: "chair",
        category: "furniture",
        name: "식탁 의자",
        x: 4200,
        y: 6200,
        width: 450,
        depth: 500,
        height: 900,
        rotation: 0,
        zIndex: 0,
        locked: false,
      },
      {
        id: "f3",
        type: "chair",
        category: "furniture",
        name: "식탁 의자",
        x: 4700,
        y: 6200,
        width: 450,
        depth: 500,
        height: 900,
        rotation: 0,
        zIndex: 0,
        locked: false,
      },
    ];

    const summary = computeReportSummary("우리집 84㎡", "거실 중심안", structure, furniture);
    expect(summary.projectName).toBe("우리집 84㎡");
    expect(summary.scenarioName).toBe("거실 중심안");
    expect(summary.roomCount).toBe(structure.rooms.length);
    expect(summary.totalAreaSqm).toBeGreaterThan(70);
    expect(summary.totalPyeong).toBeGreaterThan(20);
    expect(summary.furnitureCount).toBe(3);
    expect(summary.furnitureGroups[0]).toMatchObject({ name: "식탁 의자", count: 2 });
  });

  it("sanitizes unsafe characters in share card filename", () => {
    const name = buildReportFileName("우리집: 84㎡ / A안", "거실*배치");
    expect(name).toBe("우리집-84㎡-A안-거실배치-공유카드.png");
  });
});
