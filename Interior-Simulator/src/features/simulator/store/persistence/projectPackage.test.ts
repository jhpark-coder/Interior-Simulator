import { describe, expect, it } from "vitest";
import type { InteriorProject } from "../../domain/project";
import { createRectangularStructureFixture } from "../../domain/structure";
import {
  createProjectPackage,
  readProjectPackage,
} from "./projectPackage";

function packageProject(): InteriorProject {
  const timestamp = "2026-08-05T00:00:00.000Z";
  const structure = createRectangularStructureFixture();
  return {
    version: "2.0.0",
    id: "package-project",
    name: "패키지 테스트",
    sources: [
      {
        id: "source-1",
        fileName: "plan.png",
        mimeType: "image/png",
        assetId: "asset-1",
        widthPx: 100,
        heightPx: 100,
        opacity: 0.5,
        visible: true,
        locked: true,
        transform: { x: 0, y: 0, rotation: 0, scaleMmPerPixel: 10 },
        adjustments: {
          brightness: 0,
          contrast: 0,
          threshold: null,
          grayscale: false,
        },
        calibrationAnchors: [],
      },
    ],
    assets: [
      {
        id: "asset-1",
        kind: "floorplan",
        fileName: "plan.png",
        mimeType: "image/png",
        size: 4,
        createdAt: timestamp,
      },
    ],
    structureRevisions: [
      {
        id: "revision-1",
        name: "구조",
        origin: "manual",
        structure,
        createdAt: timestamp,
      },
    ],
    activeStructureRevisionId: "revision-1",
    scenarios: [
      {
        id: "scenario-1",
        name: "배치",
        structureRevisionId: "revision-1",
        furniture: [],
        materials: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ],
    activeScenarioId: "scenario-1",
    memoryPins: [],
    savedViewpoints: [],
    meta: { createdAt: timestamp, updatedAt: timestamp },
  };
}

describe("project package", () => {
  it("round-trips project JSON and binary assets", async () => {
    const project = packageProject();
    const bytes = await createProjectPackage(project, async (assetId) =>
      assetId === "asset-1" ? new Uint8Array([1, 2, 3, 4]) : null
    );
    const imported = await readProjectPackage(bytes);
    expect(imported.project).toEqual(project);
    expect([...imported.assets.get("asset-1")!]).toEqual([1, 2, 3, 4]);
  });

  it("rejects packages missing a registered asset", async () => {
    const project = packageProject();
    await expect(createProjectPackage(project, async () => null)).rejects.toThrow(
      "미디어"
    );
  });

  it("preserves large multi-photo packages across repeated export/import cycles", async () => {
    const base = packageProject();
    const assetBytes = new Map<string, Uint8Array>();
    assetBytes.set("asset-1", new Uint8Array([1, 2, 3, 4]));

    for (let i = 0; i < 8; i += 1) {
      const photoId = `photo-${i}`;
      const thumbId = `thumb-${i}`;
      const photoData = new Uint8Array(256 * 1024);
      photoData[0] = i + 1;
      photoData[photoData.length - 1] = 255 - i;
      const thumbData = new Uint8Array(16 * 1024);
      thumbData[0] = 100 + i;

      assetBytes.set(photoId, photoData);
      assetBytes.set(thumbId, thumbData);
      base.assets.push(
        {
          id: photoId,
          kind: "photo",
          fileName: `photo-${i}.jpg`,
          mimeType: "image/jpeg",
          size: photoData.byteLength,
          createdAt: base.meta.createdAt,
        },
        {
          id: thumbId,
          kind: "thumbnail",
          fileName: `thumb-${i}.jpg`,
          mimeType: "image/jpeg",
          size: thumbData.byteLength,
          createdAt: base.meta.createdAt,
        }
      );
      base.memoryPins.push({
        id: `pin-${i}`,
        position: { x: 500 + i * 200, y: 1000 },
        title: `사진 기록 ${i}`,
        note: `반복 백업 테스트 ${i}`,
        assetIds: [photoId],
        temporalState: "current",
        createdAt: base.meta.createdAt,
        updatedAt: base.meta.createdAt,
      });
    }

    let currentProject = base;
    let currentAssets = assetBytes;
    for (let cycle = 0; cycle < 3; cycle += 1) {
      const packaged = await createProjectPackage(
        currentProject,
        async (assetId) => currentAssets.get(assetId) ?? null
      );
      const restored = await readProjectPackage(packaged);
      expect(restored.project).toEqual(base);
      expect(restored.assets.size).toBe(assetBytes.size);
      for (const [id, expected] of assetBytes) {
        const actual = restored.assets.get(id);
        expect(actual?.byteLength).toBe(expected.byteLength);
        expect(actual?.[0]).toBe(expected[0]);
        expect(actual?.[actual.byteLength - 1]).toBe(expected[expected.byteLength - 1]);
      }
      currentProject = restored.project;
      currentAssets = restored.assets;
    }
  });
});
