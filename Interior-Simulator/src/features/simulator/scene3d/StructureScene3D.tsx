import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  OrbitControls,
} from "@react-three/drei";
import { Vector3, type PerspectiveCamera } from "three";
import { useSimulatorStore } from "../store/useSimulatorStore";
import { useFurnitureReview } from "../hooks/useFurnitureReview";
// drei의 preset="apartment"와 같은 파일(CC0). 외부 CDN 없이 오프라인에서도 3D를 띄우기 위해 번들한다.
import apartmentHdrUrl from "./assets/lebombo_1k.hdr?url";
import { FurnitureMesh } from "./FurnitureMesh";
import { MemoryPinMarkers } from "./MemoryPinMarkers";
import { StructureMesh } from "./StructureMesh";
import { getStructureBounds } from "./structure3dMath";
import {
  COMPASS_LABELS,
  computeSunState,
  formatSolarHour,
  type CompassFacing,
} from "./sunlightMath";
import { FLOOR_PATTERN_OPTIONS, type FloorPatternId } from "./floorTextures";
import "./StructureScene3D.css";

type CameraPreset = "iso" | "top" | "front";
const COMPASS_OPTIONS: CompassFacing[] = ["south", "east", "west", "north"];
const TIME_PRESETS: Array<{ label: string; hour: number }> = [
  { label: "오전 9시", hour: 9 },
  { label: "정오 12시", hour: 12 },
  { label: "오후 4시", hour: 16 },
  { label: "오후 6시", hour: 18 },
];
import {
  canWalkBetween,
  findWalkLookTarget,
  findWalkStartPosition,
  isWalkPositionValid,
} from "./walkCollision";

function StructureCameraRig({
  position,
  target,
  near,
  far,
  fov,
  resetKey,
}: {
  position: [number, number, number];
  target: [number, number, number];
  near: number;
  far: number;
  fov: number;
  resetKey: string;
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  useEffect(() => {
    camera.position.set(...position);
    camera.near = near;
    camera.far = far;
    camera.fov = fov;
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
  }, [camera, far, fov, near, position, resetKey, target]);
  return null;
}

function WalkControls() {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const canvas = useThree((state) => state.gl.domElement);
  const structure = useSimulatorStore((state) => state.structure);
  const viewpoints = useSimulatorStore((state) => state.savedViewpoints);
  const activeViewpointId = useSimulatorStore(
    (state) => state.activeViewpointId
  );
  const keys = useRef(new Set<string>());
  const dragging = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const yaw = useRef(0);
  const pitch = useRef(0);
  const direction = useMemo(() => new Vector3(), []);
  const side = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    const down = (event: KeyboardEvent) => {
      // 프로젝트 이름·메모를 입력하는 동안 카메라가 움직이지 않게 한다.
      if (isTyping(event.target)) return;
      keys.current.add(event.code);
    };
    const up = (event: KeyboardEvent) => keys.current.delete(event.code);
    // 키를 누른 채 Alt+Tab 등으로 창을 떠나면 keyup이 오지 않아 계속 걸어가므로 비운다.
    const release = () => keys.current.clear();
    const releaseWhenHidden = () => {
      if (document.visibilityState === "hidden") release();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", releaseWhenHidden);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", releaseWhenHidden);
    };
  }, []);

  useEffect(() => {
    const viewpoint = viewpoints.find((item) => item.id === activeViewpointId);
    if (!viewpoint) return;
    camera.position.set(
      viewpoint.position.x,
      viewpoint.position.y,
      viewpoint.position.z
    );
    camera.lookAt(
      viewpoint.target.x,
      viewpoint.target.y,
      viewpoint.target.z
    );
  }, [activeViewpointId, camera, viewpoints]);

  useEffect(() => {
    const lookToward = (x: number, y: number, z: number) => {
      const length = Math.hypot(x, y, z) || 1;
      yaw.current = Math.atan2(-x, -z);
      pitch.current = Math.max(
        -Math.PI / 2 + 0.1,
        Math.min(Math.PI / 2 - 0.1, Math.asin(y / length))
      );
      camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
      camera.updateMatrixWorld();
    };

    const current = { x: camera.position.x, y: camera.position.z };
    if (isWalkPositionValid(current, structure)) {
      camera.position.y = 1600;
      camera.getWorldDirection(direction);
      if (direction.lengthSq() < 0.0001) direction.set(0, 0, -1);
      lookToward(direction.x, direction.y, direction.z);
      return;
    }
    const start = findWalkStartPosition(structure);
    if (start) {
      camera.position.set(start.x, 1600, start.y);
      const lookTarget = findWalkLookTarget(start, structure);
      lookToward(lookTarget.x - start.x, -220, lookTarget.y - start.y);
    }
  }, [camera, direction, structure]);

  useEffect(() => {
    const previousCursor = canvas.style.cursor;
    canvas.style.cursor = "grab";
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      dragging.current = true;
      lastPointer.current = { x: event.clientX, y: event.clientY };
      canvas.style.cursor = "grabbing";
      canvas.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging.current) return;
      const dx = event.clientX - lastPointer.current.x;
      const dy = event.clientY - lastPointer.current.y;
      lastPointer.current = { x: event.clientX, y: event.clientY };
      yaw.current -= dx * 0.003;
      pitch.current = Math.max(
        -Math.PI / 2 + 0.1,
        Math.min(Math.PI / 2 - 0.1, pitch.current - dy * 0.003)
      );
      camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
      camera.updateMatrixWorld();
      event.preventDefault();
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!dragging.current) return;
      dragging.current = false;
      canvas.style.cursor = "grab";
      canvas.releasePointerCapture?.(event.pointerId);
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      canvas.style.cursor = previousCursor;
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [camera, canvas]);

  useFrame((_, delta) => {
    const forward =
      keys.current.has("KeyW") || keys.current.has("ArrowUp")
        ? 1
        : keys.current.has("KeyS") || keys.current.has("ArrowDown")
          ? -1
          : 0;
    const strafe =
      keys.current.has("KeyD") || keys.current.has("ArrowRight")
        ? 1
        : keys.current.has("KeyA") || keys.current.has("ArrowLeft")
          ? -1
          : 0;
    if (forward === 0 && strafe === 0) return;

    camera.getWorldDirection(direction);
    direction.y = 0;
    direction.normalize();
    side.crossVectors(direction, camera.up).normalize();
    const distance = Math.min(delta, 0.05) * 1400;
    const dx = (direction.x * forward + side.x * strafe) * distance;
    const dz = (direction.z * forward + side.z * strafe) * distance;
    const from = { x: camera.position.x, y: camera.position.z };
    const combined = { x: from.x + dx, y: from.y + dz };
    if (canWalkBetween(from, combined, structure)) {
      camera.position.x = combined.x;
      camera.position.z = combined.y;
    } else {
      const alongX = { x: from.x + dx, y: from.y };
      const alongZ = { x: from.x, y: from.y + dz };
      if (canWalkBetween(from, alongX, structure)) {
        camera.position.x = alongX.x;
      }
      if (canWalkBetween(from, alongZ, structure)) {
        camera.position.z = alongZ.y;
      }
    }
    camera.position.y = 1600;
  });

  return null;
}

export function StructureScene3D({
  memoryMode = false,
  showScenarioMaterials = false,
}: {
  memoryMode?: boolean;
  showScenarioMaterials?: boolean;
}) {
  const structure = useSimulatorStore((state) => state.structure);
  const furniture = useSimulatorStore((state) => state.furniture);
  const navigationMode = useSimulatorStore((state) => state.navigationMode);
  const setNavigationMode = useSimulatorStore((state) => state.setNavigationMode);
  const activeMaterials = useSimulatorStore((state) => state.activeMaterials);
  const selectedEntity = useSimulatorStore((state) => state.selectedEntity);
  const updateFurniture = useSimulatorStore((state) => state.updateFurniture);
  const commitHistory = useSimulatorStore((state) => state.commitHistory);
  const { clearFractionByOpening } = useFurnitureReview();
  const viewpoints = useSimulatorStore((state) => state.savedViewpoints);
  const activeViewpointId = useSimulatorStore(
    (state) => state.activeViewpointId
  );
  const activeViewpoint = viewpoints.find(
    (viewpoint) => viewpoint.id === activeViewpointId
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [presetVersion, setPresetVersion] = useState(0);
  const [sunPanelOpen, setSunPanelOpen] = useState(false);
  const [sunFacing, setSunFacing] = useState<CompassFacing>("south");
  const [sunHour, setSunHour] = useState(14);
  const [nightMode, setNightMode] = useState(false);
  const [floorPattern, setFloorPattern] = useState<FloorPatternId>("wood-plank");
  const [floorPanelOpen, setFloorPanelOpen] = useState(false);

  const selectedFurniture =
    selectedEntity?.kind === "furniture"
      ? furniture.find((f) => f.id === selectedEntity.id) ?? null
      : null;

  const bounds = useMemo(() => getStructureBounds(structure), [structure]);
  const maxDimension = Math.max(bounds.width, bounds.height, 4000);
  const sun = useMemo(
    () => computeSunState(sunFacing, sunHour, bounds, maxDimension),
    [bounds, maxDimension, sunFacing, sunHour]
  );
  const target = useMemo<[number, number, number]>(
    () => [bounds.centerX, structure.ceilingHeight * 0.35, bounds.centerY],
    [bounds.centerX, bounds.centerY, structure.ceilingHeight]
  );
  const position = useMemo<[number, number, number]>(() => {
    if (activeViewpoint) {
      return [
        activeViewpoint.position.x,
        activeViewpoint.position.y,
        activeViewpoint.position.z,
      ];
    }
    if (cameraPreset === "top") {
      return [
        bounds.centerX,
        Math.max(structure.ceilingHeight * 3.2, maxDimension * 1.9),
        bounds.centerY + maxDimension * 0.08,
      ];
    }
    if (cameraPreset === "front") {
      return [
        bounds.centerX,
        Math.max(structure.ceilingHeight * 1.35, maxDimension * 0.62),
        bounds.centerY + maxDimension * 1.85,
      ];
    }
    return [
      bounds.centerX + maxDimension * 1.48,
      Math.max(structure.ceilingHeight * 2.0, maxDimension * 1.12),
      bounds.centerY + maxDimension * 1.56,
    ];
  }, [
    activeViewpoint,
    bounds.centerX,
    bounds.centerY,
    cameraPreset,
    maxDimension,
    structure.ceilingHeight,
  ]);
  const cameraTarget = useMemo<[number, number, number]>(
    () =>
      activeViewpoint
        ? [
            activeViewpoint.target.x,
            activeViewpoint.target.y,
            activeViewpoint.target.z,
          ]
        : target,
    [activeViewpoint, target]
  );
  const far = maxDimension * 10;
  const isWalking = navigationMode === "walk";

  const selectPreset = (preset: CameraPreset) => {
    if (isWalking) setNavigationMode("orbit");
    setCameraPreset(preset);
    setPresetVersion((version) => version + 1);
  };

  return (
    <div className="scene3d-shell">
      {isWalking && (
        <div className="scene3d-walk-hint">
          WASD · 방향키 이동 · 드래그로 시선 회전
        </div>
      )}
      {floorPanelOpen && (
        <div
          className="scene3d-sun-panel"
          role="region"
          aria-label="3D 바닥 패턴 설정"
        >
          <div className="scene3d-sun-head">
            <strong>바닥 마감 패턴</strong>
            <span>
              {FLOOR_PATTERN_OPTIONS.find((opt) => opt.id === floorPattern)?.label}
            </span>
          </div>
          <div
            className="scene3d-sun-row"
            role="group"
            aria-label="바닥 패턴 선택"
          >
            {FLOOR_PATTERN_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={floorPattern === option.id}
                className={floorPattern === option.id ? "active" : undefined}
                onClick={() => setFloorPattern(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {sunPanelOpen && (
        <div
          className="scene3d-sun-panel"
          role="region"
          aria-label="3D 채광 설정"
        >
          <div className="scene3d-sun-head">
            <strong>채광 시뮬레이션</strong>
            <span>
              {COMPASS_LABELS[sunFacing]} · {formatSolarHour(sunHour)} · 고도{" "}
              {sun.elevationDeg}°
            </span>
          </div>
          <div
            className="scene3d-sun-row"
            role="group"
            aria-label="건물 향 선택"
          >
            {COMPASS_OPTIONS.map((facing) => (
              <button
                key={facing}
                type="button"
                aria-pressed={sunFacing === facing}
                className={sunFacing === facing ? "active" : undefined}
                onClick={() => setSunFacing(facing)}
              >
                {COMPASS_LABELS[facing]}
              </button>
            ))}
          </div>
          <label className="scene3d-sun-slider">
            <span>시간대</span>
            <input
              type="range"
              aria-label="채광 시간"
              min={6}
              max={20}
              step={0.5}
              value={sunHour}
              onChange={(event) => setSunHour(Number(event.target.value))}
            />
          </label>
          <div className="scene3d-sun-row">
            {TIME_PRESETS.map((preset) => (
              <button
                key={preset.hour}
                type="button"
                className={
                  Math.abs(sunHour - preset.hour) < 0.25 ? "active" : undefined
                }
                onClick={() => setSunHour(preset.hour)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="scene3d-hud" role="group" aria-label="3D 카메라 시점">
        <button
          type="button"
          className={!isWalking && cameraPreset === "iso" ? "active" : undefined}
          onClick={() => selectPreset("iso")}
        >
          기본 시점
        </button>
        <button
          type="button"
          className={!isWalking && cameraPreset === "top" ? "active" : undefined}
          onClick={() => selectPreset("top")}
        >
          위에서
        </button>
        <button
          type="button"
          className={!isWalking && cameraPreset === "front" ? "active" : undefined}
          onClick={() => selectPreset("front")}
        >
          정면
        </button>
        <span className="scene3d-hud-divider" aria-hidden="true" />
        <button
          type="button"
          className={isWalking ? "active" : undefined}
          aria-pressed={isWalking}
          onClick={() => setNavigationMode(isWalking ? "orbit" : "walk")}
        >
          1인칭 걷기
        </button>
        <span className="scene3d-hud-divider" aria-hidden="true" />
        <button
          type="button"
          className={sunPanelOpen ? "active" : undefined}
          aria-expanded={sunPanelOpen}
          onClick={() => {
            setSunPanelOpen((open) => !open);
            setFloorPanelOpen(false);
          }}
        >
          채광
        </button>
        <button
          type="button"
          className={nightMode ? "active" : undefined}
          aria-pressed={nightMode}
          onClick={() => setNightMode((mode) => !mode)}
        >
          야간 무드등
        </button>
        <button
          type="button"
          className={floorPanelOpen ? "active" : undefined}
          aria-expanded={floorPanelOpen}
          onClick={() => {
            setFloorPanelOpen((open) => !open);
            setSunPanelOpen(false);
          }}
        >
          바닥 패턴
        </button>
        {selectedFurniture && (
          <>
            <span className="scene3d-hud-divider" aria-hidden="true" />
            <button
              type="button"
              title={`${selectedFurniture.name} 90도 회전`}
              onClick={() => {
                updateFurniture(selectedFurniture.id, {
                  rotation: (selectedFurniture.rotation + 90) % 360,
                });
                commitHistory();
              }}
            >
              {selectedFurniture.name} +90°
            </button>
          </>
        )}
      </div>
      <Canvas
        camera={{ position, fov: isWalking || memoryMode ? 60 : 40, near: 10, far }}
        dpr={[1, 1.5]}
        shadows
        gl={{
          antialias: true,
          alpha: false,
          logarithmicDepthBuffer: true,
          preserveDrawingBuffer: true,
        }}
      >
        <StructureCameraRig
          position={position}
          target={cameraTarget}
          near={10}
          far={far}
          fov={isWalking || memoryMode ? 60 : 40}
          resetKey={`${memoryMode ? "memory" : "scene"}:${navigationMode}:${cameraPreset}:${presetVersion}`}
        />
        <color attach="background" args={[nightMode ? "#1c2230" : sun.skyColor]} />
        <fog
          attach="fog"
          args={[nightMode ? "#1c2230" : sun.skyColor, maxDimension * 3.8, far * 0.92]}
        />
        <Environment
          files={apartmentHdrUrl}
          environmentIntensity={nightMode ? 0.16 : 0.62}
        />
        <ambientLight
          intensity={nightMode ? 0.2 : sun.ambientIntensity}
          color={nightMode ? "#cdd8f0" : "#fffaf3"}
        />
        <hemisphereLight
          args={[nightMode ? "#3b4a6b" : "#ffffff", nightMode ? "#2c2520" : "#cfc3b4", nightMode ? 0.22 : 0.52]}
        />
        <directionalLight
          position={sun.position}
          intensity={nightMode ? 0.22 : sun.intensity}
          color={nightMode ? "#9db4e6" : sun.color}
          castShadow
          shadow-bias={-0.0005}
          shadow-normalBias={18}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-maxDimension}
          shadow-camera-right={maxDimension}
          shadow-camera-top={maxDimension}
          shadow-camera-bottom={-maxDimension}
          shadow-camera-near={100}
          shadow-camera-far={maxDimension * 4}
        />
        {nightMode && (
          <>
            <pointLight
              position={[bounds.centerX, structure.ceilingHeight - 240, bounds.centerY]}
              intensity={1.9}
              distance={maxDimension * 1.4}
              decay={1.4}
              color="#ffd296"
            />
            <pointLight
              position={[
                bounds.centerX - bounds.width * 0.24,
                structure.ceilingHeight - 280,
                bounds.centerY + bounds.height * 0.18,
              ]}
              intensity={1.3}
              distance={maxDimension}
              decay={1.5}
              color="#ffc67a"
            />
          </>
        )}
        <directionalLight
          position={[
            bounds.centerX - maxDimension * 0.9,
            maxDimension * 0.85,
            bounds.centerY - maxDimension * 0.7,
          ]}
          intensity={nightMode ? 0.12 : 0.35}
          color="#e8f0f8"
        />
        <StructureMesh
          structure={structure}
          materials={showScenarioMaterials ? activeMaterials : []}
          clearFractionByOpening={clearFractionByOpening}
          floorPattern={floorPattern}
        />
        {furniture.map((item) => (
          <FurnitureMesh key={item.id} item={item} nightMode={nightMode} />
        ))}
        {memoryMode && <MemoryPinMarkers />}
        <ContactShadows
          key={`${structure.id}:${structure.walls.length}:${furniture.length}`}
          position={[bounds.centerX, 2, bounds.centerY]}
          frames={1}
          opacity={0.28}
          scale={maxDimension * 1.8}
          blur={1.6}
          far={structure.ceilingHeight * 1.6}
          resolution={512}
          color="#5c4f44"
        />
        {isWalking ? (
          <WalkControls />
        ) : (
          <OrbitControls
            makeDefault
            target={cameraTarget}
            maxPolarAngle={Math.PI / 2.03}
            minPolarAngle={0.08}
            minDistance={800}
            maxDistance={maxDimension * 5}
            enableDamping
            dampingFactor={0.08}
          />
        )}
      </Canvas>
    </div>
  );
}
