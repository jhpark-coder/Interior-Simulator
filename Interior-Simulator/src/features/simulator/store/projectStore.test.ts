import { beforeEach, describe, expect, it, vi } from "vitest";
import { validateInteriorProject } from "../domain/project";
import { createRectangularStructureFixture, validateStructure } from "../domain/structure";
import { useSimulatorStore } from "./useSimulatorStore";

const createdAt = "2026-08-05T00:00:00.000Z";

function resetProjectStore() {
  const structure = createRectangularStructureFixture();
  useSimulatorStore.setState({
    projectId: "project-test",
    projectName: "테스트 집",
    projectCreatedAt: createdAt,
    projectAssets: [],
    structure,
    structureRevisions: [
      {
        id: "revision-1",
        name: "기본 구조",
        origin: "manual",
        structure: structuredClone(structure),
        createdAt,
      },
    ],
    activeStructureRevisionId: "revision-1",
    scenarios: [
      {
        id: "scenario-1",
        name: "현재 배치",
        structureRevisionId: "revision-1",
        furniture: [],
        materials: [],
        createdAt,
        updatedAt: createdAt,
      },
    ],
    activeScenarioId: "scenario-1",
    activeMaterials: [],
    furniture: [],
    floorPlanSources: [],
    floorPlanObjectUrls: {},
    activeFloorPlanSourceId: null,
    memoryPins: [],
    savedViewpoints: [],
    selectedMemoryPinId: null,
    activeViewpointId: null,
    memorySearch: "",
    navigationMode: "orbit",
    structurePast: [],
    structureFuture: [],
    historyPast: [],
    historyFuture: [],
  });
}

function state() {
  return useSimulatorStore.getState();
}

describe("projectSlice", () => {
  beforeEach(resetProjectStore);

  it("creates independent scenarios and restores their furniture", () => {
    state().addFurniture("desk");
    const firstFurnitureId = state().furniture[0].id;
    const secondId = state().createScenario("빈집");
    expect(state().activeScenarioId).toBe(secondId);
    expect(state().furniture).toHaveLength(0);

    state().switchScenario("scenario-1");
    expect(state().furniture[0].id).toBe(firstFurnitureId);
    state().switchScenario(secondId);
    expect(state().furniture).toHaveLength(0);
  });

  it("duplicates a scenario without sharing furniture ids", () => {
    state().addFurniture("chair");
    state().syncActiveScenario();
    const copyId = state().duplicateScenario("scenario-1", "의자 배치 복사");
    expect(copyId).not.toBeNull();
    expect(state().furniture).toHaveLength(1);
    expect(state().furniture[0].id).not.toBe(
      state().scenarios.find((item) => item.id === "scenario-1")?.furniture[0].id
    );
  });

  it("keeps finish materials independent between scenarios", () => {
    state().setScenarioMaterial("all-walls", "wall", "#ddeeff");
    const secondId = state().createScenario("어두운 배치");
    state().setScenarioMaterial("all-walls", "wall", "#222222");

    state().switchScenario("scenario-1");
    expect(state().activeMaterials[0].color).toBe("#ddeeff");
    state().switchScenario(secondId);
    expect(state().activeMaterials[0].color).toBe("#222222");
  });

  it("creates and restores structure revisions", () => {
    state().removeWall("rect-east");
    const revisionId = state().createStructureRevision("동쪽 벽 제거");
    expect(state().structureRevisions).toHaveLength(2);
    state().restoreStructureRevision("revision-1");
    expect(state().structure.walls).toHaveLength(4);
    expect(state().structurePast).toHaveLength(0);
    state().renameStructureRevision("revision-1", "원본 평면");
    expect(state().structureRevisions[0].name).toBe("원본 평면");
    state().restoreStructureRevision(revisionId);
    expect(state().structure.walls).toHaveLength(3);
  });

  it("keeps unsaved structure edits when switching revisions back and forth", () => {
    state().removeWall("rect-east");
    const editedId = state().createStructureRevision("수정본");
    // 리비전을 만든 뒤에도 계속 편집한다. 이 편집은 아직 저장 전이다.
    state().removeWall("rect-west");
    expect(state().structure.walls).toHaveLength(2);

    state().restoreStructureRevision("revision-1");
    expect(state().structure.walls).toHaveLength(4);
    state().restoreStructureRevision(editedId);
    expect(state().structure.walls).toHaveLength(2);
  });

  it("keeps unsaved structure edits when switching scenarios on different revisions", () => {
    state().createStructureRevision("배치안 1 구조");
    const secondId = state().createScenario("배치안 2");
    state().restoreStructureRevision("revision-1");
    // 배치안 2(revision-1)에서 벽을 지운 뒤 저장 전에 배치안을 오간다.
    state().removeWall("rect-east");

    state().switchScenario("scenario-1");
    expect(state().structure.walls).toHaveLength(4);
    state().switchScenario(secondId);
    expect(state().structure.walls).toHaveLength(3);
  });

  it("does not bring furniture from the previous scenario back on undo", () => {
    state().addFurniture("desk");
    state().addFurniture("chair");
    state().createScenario("빈 배치");
    expect(state().historyPast).toHaveLength(0);
    state().undo();
    expect(state().furniture).toHaveLength(0);

    state().switchScenario("scenario-1");
    const copyId = state().duplicateScenario("scenario-1", "복사본");
    expect(state().activeScenarioId).toBe(copyId);
    state().undo();
    expect(state().furniture).toHaveLength(2);
  });

  it("does not delete the final scenario", () => {
    state().deleteScenario("scenario-1");
    expect(state().scenarios).toHaveLength(1);
  });

  it("restores the remaining scenario structure when deleting the active scenario", () => {
    state().removeWall("rect-east");
    const changedRevisionId = state().createStructureRevision("동쪽 벽 제거");
    const baseScenarioId = state().createScenario("기본 구조 배치");
    state().restoreStructureRevision("revision-1");

    state().switchScenario("scenario-1");
    expect(state().activeStructureRevisionId).toBe(changedRevisionId);
    expect(state().structure.walls).toHaveLength(3);

    state().deleteScenario("scenario-1");

    expect(state().activeScenarioId).toBe(baseScenarioId);
    expect(state().activeStructureRevisionId).toBe("revision-1");
    expect(state().structure.walls).toHaveLength(4);
  });

  it("recomputes structure issues when switching scenarios changes the structure", () => {
    // 동쪽 벽을 지운 리비전은 열린 끝점 오류가 있고, 기본 구조는 오류가 없다.
    state().removeWall("rect-east");
    state().createStructureRevision("동쪽 벽 제거");
    const baseScenarioId = state().createScenario("기본 구조 배치");
    state().restoreStructureRevision("revision-1");
    expect(state().structureIssues).toEqual([]);

    state().switchScenario("scenario-1");
    expect(state().structure.walls).toHaveLength(3);
    expect(state().structureIssues.length).toBeGreaterThan(0);
    expect(state().structureIssues).toEqual(validateStructure(state().structure));

    state().switchScenario(baseScenarioId);
    expect(state().structure.walls).toHaveLength(4);
    expect(state().structureIssues).toEqual([]);
  });

  it("recomputes structure issues when importing a project", () => {
    const cleanProject = state().snapshotProject();
    state().removeWall("rect-east");
    const brokenProject = state().snapshotProject();
    expect(state().structureIssues.length).toBeGreaterThan(0);

    state().importProject(cleanProject);
    expect(state().structureIssues).toEqual([]);

    state().importProject(brokenProject);
    expect(state().structureIssues.length).toBeGreaterThan(0);
    expect(state().structureIssues).toEqual(validateStructure(state().structure));
  });

  it("creates a schema-valid project snapshot", () => {
    state().addFurniture("table");
    const project = state().snapshotProject();
    const validation = validateInteriorProject(project);
    expect(validation.success).toBe(true);
    expect(project.scenarios[0].furniture).toHaveLength(1);
    expect(project.structureRevisions[0].structure).toEqual(state().structure);
  });

  it("imports project state and active scenario", () => {
    state().addFurniture("bed");
    const project = state().snapshotProject();
    state().createScenario("다른 배치");
    expect(state().furniture).toHaveLength(0);
    state().importProject(project);
    expect(state().projectName).toBe("테스트 집");
    expect(state().activeScenarioId).toBe("scenario-1");
    expect(state().furniture[0].type).toBe("bed");
  });

  it("round trips memory pins and saved viewpoints", () => {
    const pinId = state().addMemoryPin({ x: 1000, y: 1000 });
    state().updateMemoryPin(pinId, { note: "창가 사진" });
    state().addSavedViewpoint("창가", { x: 1000, y: 1600, z: 1000 }, { x: 2000, y: 1400, z: 1000 });
    const project = state().snapshotProject();

    useSimulatorStore.setState({ memoryPins: [], savedViewpoints: [] });
    state().importProject(project);

    expect(state().memoryPins[0].note).toBe("창가 사진");
    expect(state().savedViewpoints[0].name).toBe("창가");
  });

  it("creates a clean independent project", () => {
    state().addFurniture("desk");
    state().addMemoryPin({ x: 1000, y: 1000 });
    state().setMemorySearch("창가");
    state().setNavigationMode("walk");
    const oldProjectId = state().projectId;
    const newProjectId = state().createNewProject("새 아파트");

    expect(newProjectId).not.toBe(oldProjectId);
    expect(state().projectName).toBe("새 아파트");
    expect(state().furniture).toEqual([]);
    expect(state().memoryPins).toEqual([]);
    expect(state().memorySearch).toBe("");
    expect(state().navigationMode).toBe("orbit");
    expect(state().scenarios).toHaveLength(1);
    expect(state().structureRevisions).toHaveLength(1);
  });

  it("clears transient placement, detection, and object URLs on new project or import", () => {
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    try {
      const snapshot = state().snapshotProject();
      useSimulatorStore.setState({
        floorPlanObjectUrls: { "asset-a": "blob:old-a", "asset-b": "blob:old-b" },
        pendingFurniture: {
          type: "bed",
          name: "침대",
          x: 1000,
          y: 1000,
          width: 2000,
          depth: 1500,
          height: 500,
          rotation: 0,
          zIndex: 1,
          locked: false,
          color: "#ccc",
          category: "furniture",
        },
        placingFurnitureId: "furn-1",
        detectionStatus: "review",
        detectionError: "old error",
        selectedDetectionCandidateId: "cand-1",
      });

      state().createNewProject("초기화 확인");
      expect(revokeSpy).toHaveBeenCalledWith("blob:old-a");
      expect(revokeSpy).toHaveBeenCalledWith("blob:old-b");
      expect(state().floorPlanObjectUrls).toEqual({});
      expect(state().pendingFurniture).toBeNull();
      expect(state().placingFurnitureId).toBeNull();
      expect(state().detectionStatus).toBe("idle");
      expect(state().detectionError).toBeNull();
      expect(state().selectedDetectionCandidateId).toBeNull();
      expect(state().structureIssues).toEqual(validateStructure(state().structure));

      revokeSpy.mockClear();
      useSimulatorStore.setState({
        floorPlanObjectUrls: { "asset-c": "blob:old-c" },
        pendingFurniture: {
          type: "desk",
          name: "책상",
          x: 1200,
          y: 1200,
          width: 1200,
          depth: 600,
          height: 740,
          rotation: 0,
          zIndex: 1,
          locked: false,
          color: "#aaa",
          category: "furniture",
        },
        placingFurnitureId: "furn-2",
        detectionStatus: "analyzing",
        detectionError: "running err",
      });

      state().importProject(snapshot);
      expect(revokeSpy).toHaveBeenCalledWith("blob:old-c");
      expect(state().floorPlanObjectUrls).toEqual({});
      expect(state().pendingFurniture).toBeNull();
      expect(state().placingFurnitureId).toBeNull();
      expect(state().detectionStatus).toBe("idle");
      expect(state().detectionError).toBeNull();
    } finally {
      revokeSpy.mockRestore();
    }
  });
});
