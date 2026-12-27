import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Stage } from "react-konva";
import type Konva from "konva";
import { useSimulatorStore } from "../store/useSimulatorStore";
import { getStructureBounds } from "../scene3d/structure3dMath";
import { useFurnitureReview } from "../hooks/useFurnitureReview";
import { FurnitureLayer } from "../components/FurnitureLayer";
import { SnapToggle } from "../components/shell/SnapToggle";
import { findNarrowWalkways } from "../utils/walkway";
import { computeDistanceGuides } from "../utils/wallSnap";
import { DistanceGuidesLayer } from "./DistanceGuidesLayer";
import { FloorPlanLayer } from "./FloorPlanLayer";
import { StructureLayer } from "./StructureLayer";
import { useCanvasSize } from "./useCanvasSize";
import { WalkwayLayer } from "./WalkwayLayer";
import "./StructureCanvas.css";

export function ScenarioCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const { size, measured } = useCanvasSize(containerRef);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const [viewport, setViewport] = useState({ x: 70, y: 70, scale: 0.08 });

  const structure = useSimulatorStore((state) => state.structure);
  const issues = useSimulatorStore((state) => state.structureIssues);
  const room = useSimulatorStore((state) => state.room);
  const setRoom = useSimulatorStore((state) => state.setRoom);
  const furniture = useSimulatorStore((state) => state.furniture);
  const materials = useSimulatorStore((state) => state.activeMaterials);
  const pendingFurniture = useSimulatorStore(
    (state) => state.pendingFurniture
  );
  const placingFurnitureId = useSimulatorStore(
    (state) => state.placingFurnitureId
  );
  const placingFurniture = useSimulatorStore(
    (state) => state.placingFurniture
  );
  const selectedEntity = useSimulatorStore((state) => state.selectedEntity);
  const selectEntity = useSimulatorStore((state) => state.selectEntity);
  const clearSelection = useSimulatorStore((state) => state.clearSelection);
  const startPlacement = useSimulatorStore(
    (state) => state.startPlacementForFurniture
  );
  const updateFurniture = useSimulatorStore(
    (state) => state.updateFurniture
  );
  const updatePending = useSimulatorStore(
    (state) => state.updatePendingFurniture
  );
  const updatePlacing = useSimulatorStore(
    (state) => state.updatePlacementFurniture
  );
  const sources = useSimulatorStore((state) => state.floorPlanSources);
  const objectUrls = useSimulatorStore((state) => state.floorPlanObjectUrls);
  const activeSourceId = useSimulatorStore(
    (state) => state.activeFloorPlanSourceId
  );
  const activeSource =
    sources.find((source) => source.id === activeSourceId) ?? null;
  const bounds = getStructureBounds(structure);
  const { flaggedIds, blockedOpeningIds } = useFurnitureReview();
  const [showWalkways, setShowWalkways] = useState(false);
  const [wallSnapEnabled, setWallSnapEnabled] = useState(true);
  const [showDistanceGuides, setShowDistanceGuides] = useState(true);
  const walkways = useMemo(
    () => (showWalkways ? findNarrowWalkways(furniture, structure) : []),
    [furniture, showWalkways, structure]
  );

  const activeGuideTarget = useMemo(() => {
    if (pendingFurniture) return { ...pendingFurniture, id: "__pending__" };
    if (placingFurniture) return { ...placingFurniture, id: placingFurnitureId ?? "__placing__" };
    if (selectedEntity?.kind === "furniture") {
      return furniture.find((f) => f.id === selectedEntity.id) ?? null;
    }
    return null;
  }, [furniture, pendingFurniture, placingFurniture, placingFurnitureId, selectedEntity]);

  const distanceGuides = useMemo(
    () =>
      showDistanceGuides && activeGuideTarget
        ? computeDistanceGuides(activeGuideTarget, structure, furniture)
        : [],
    [activeGuideTarget, furniture, showDistanceGuides, structure]
  );

  useEffect(() => {
    const width = Math.max(1000, bounds.maxX, bounds.width);
    const height = Math.max(1000, bounds.maxY, bounds.height);
    if (room.width !== width || room.height !== height) {
      setRoom({ width, height, ceilingHeight: structure.ceilingHeight });
    }
  }, [
    bounds.height,
    bounds.maxX,
    bounds.maxY,
    bounds.width,
    room.height,
    room.width,
    setRoom,
    structure.ceilingHeight,
  ]);

  // 처음 실제 크기를 읽을 때와 구조가 바뀔 때만 맞춘다. 이후 크기 변화(인스펙터가
  // 길어져 캔버스가 늘어나는 경우 등)에는 사용자의 확대·이동을 유지한다.
  useEffect(() => {
    const padding = 70;
    const size = sizeRef.current;
    const scale = Math.max(
      0.02,
      Math.min(
        0.5,
        (size.width - padding * 2) / Math.max(1, bounds.width),
        (size.height - padding * 2) / Math.max(1, bounds.height)
      )
    );
    setViewport({
      scale,
      x: padding - bounds.minX * scale,
      y: padding - bounds.minY * scale,
    });
  }, [
    bounds.height,
    bounds.minX,
    bounds.minY,
    bounds.width,
    structure.id,
    measured,
  ]);

  const handleWheel = (event: Konva.KonvaEventObject<WheelEvent>) => {
    if (pendingFurniture || placingFurniture) return;
    event.evt.preventDefault();
    const pointer = stageRef.current?.getPointerPosition();
    if (!pointer) return;
    const world = {
      x: (pointer.x - viewport.x) / viewport.scale,
      y: (pointer.y - viewport.y) / viewport.scale,
    };
    const scale = Math.max(
      0.02,
      Math.min(
        0.8,
        viewport.scale * (event.evt.deltaY > 0 ? 0.88 : 1.12)
      )
    );
    setViewport({
      scale,
      x: pointer.x - world.x * scale,
      y: pointer.y - world.y * scale,
    });
  };

  const handleFurnitureSelect = useCallback(
    (id: string) => selectEntity({ kind: "furniture", id }),
    [selectEntity]
  );

  return (
    <div className="structure-canvas" ref={containerRef}>
      <div className="structure-canvas-status">
        <strong>
          가구를 배치하고 드래그해 이동하세요. 배치안은 구조와 별도로 저장됩니다.
        </strong>
        <span>
          {Math.round(viewport.scale * 1000)}% · 가구 {furniture.length}개
          {showWalkways && ` · 좁은 통로 ${walkways.length}곳`}
        </span>
        <label
          className="canvas-toggle"
          title="가구와 가구, 가구와 벽 사이 틈을 표시합니다. 빨강은 600mm 미만, 주황은 900mm 미만입니다."
        >
          <input
            type="checkbox"
            checked={showWalkways}
            onChange={(event) => setShowWalkways(event.target.checked)}
          />
          통행 폭
        </label>
        <label
          className="canvas-toggle"
          title="가구를 벽 가까이 끌면 자동으로 벽면에 밀착하고 방향을 정렬합니다."
        >
          <input
            type="checkbox"
            checked={wallSnapEnabled}
            onChange={(event) => setWallSnapEnabled(event.target.checked)}
          />
          벽 밀착
        </label>
        <label
          className="canvas-toggle"
          title="선택하거나 이동 중인 가구에서 주변 벽·이웃 가구까지의 거리(mm)를 표시합니다."
        >
          <input
            type="checkbox"
            checked={showDistanceGuides}
            onChange={(event) => setShowDistanceGuides(event.target.checked)}
          />
          거리 가이드
        </label>
        <SnapToggle />
      </div>
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.scale}
        scaleY={viewport.scale}
        draggable={!pendingFurniture && !placingFurniture}
        onDragMove={(event) =>
          setViewport((current) => ({
            ...current,
            x: event.target.x(),
            y: event.target.y(),
          }))
        }
        onWheel={handleWheel}
        onClick={(event) => {
          if (event.target === event.target.getStage()) clearSelection();
        }}
        onTap={(event) => {
          if (event.target === event.target.getStage()) clearSelection();
        }}
      >
        <FloorPlanLayer
          source={activeSource}
          objectUrl={
            activeSource ? objectUrls[activeSource.assetId] : undefined
          }
          selected={false}
          onSelect={() => undefined}
          onMove={() => undefined}
        />
        <StructureLayer
          structure={structure}
          issues={issues}
          selected={null}
          scale={viewport.scale}
          interactive={false}
          materials={materials}
          onSelect={() => undefined}
          onMoveEndpoint={() => undefined}
          onMoveOpening={() => undefined}
          blockedOpeningIds={blockedOpeningIds}
        />
        <FurnitureLayer
          furniture={furniture}
          pendingFurniture={pendingFurniture}
          placingFurnitureId={placingFurnitureId}
          placingFurniture={placingFurniture}
          room={room}
          selectedEntity={selectedEntity}
          onSelect={handleFurnitureSelect}
          onStartPlacement={startPlacement}
          onUpdate={updateFurniture}
          onUpdatePending={updatePending}
          onUpdatePlacing={updatePlacing}
          flaggedIds={flaggedIds}
          wallSnapEnabled={wallSnapEnabled}
          structure={structure}
        />
        {showDistanceGuides && (
          <DistanceGuidesLayer guides={distanceGuides} scale={viewport.scale} />
        )}
        {showWalkways && <WalkwayLayer gaps={walkways} scale={viewport.scale} />}
      </Stage>
    </div>
  );
}
