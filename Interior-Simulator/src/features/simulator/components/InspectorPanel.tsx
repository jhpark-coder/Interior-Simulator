import { useState, useEffect, useCallback } from "react";
import "./InspectorPanel.css";
import { useSimulatorStore } from "../store/useSimulatorStore";
import { useShallow } from "zustand/react/shallow";
import type { Room, WallSide, FurnitureType } from "../types";
import { DEFAULT_FURNITURE_COLOR } from "../constants";
import { snapFurnitureToNearestWall } from "../utils/wallSnap";
import { isAttachableType, isParentType, getChildren } from "../utils";

function isMonitorType(type: FurnitureType): boolean {
  return type === "monitor-stand" || type === "monitor-arm";
}

/** Default inches for a monitor type, derived from arm/stand proportions */
function defaultMonitorInches(
  type: FurnitureType,
  name: string,
  width: number,
  depth: number,
  height: number,
): number {
  const MM_PER_INCH = 25.4;
  let monitorW: number;
  let monitorH: number;
  if (type === "monitor-stand") {
    monitorW = width * 0.92;
    monitorH = height * 0.6;
  } else if (name.includes("기둥")) {
    monitorW = depth * 0.85;
    monitorH = height * 0.45;
  } else {
    monitorW = depth * 0.85;
    monitorH = height * 0.5;
  }
  const diagMM = Math.sqrt(monitorW * monitorW + monitorH * monitorH);
  return diagMM / MM_PER_INCH;
}

const wallLabels: Record<WallSide, string> = {
  north: "북쪽",
  east: "동쪽",
  south: "남쪽",
  west: "서쪽",
};

function DeferredNumberInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  const [localValue, setLocalValue] = useState(String(value));

  useEffect(() => {
    setLocalValue(String(value));
  }, [value]);

  const commit = useCallback(() => {
    const num = Number(localValue);
    if (!Number.isNaN(num)) {
      onChange(num);
    } else {
      setLocalValue(String(value));
    }
  }, [localValue, onChange, value]);

  return (
    <input
      type="number"
      value={localValue}
      min={0}
      step={10}
      onChange={(e) => setLocalValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        }
      }}
    />
  );
}

const numberField = (
  label: string,
  value: number,
  onChange: (next: number) => void
) => (
  <label className="inspector-field">
    <span>{label}</span>
    <DeferredNumberInput value={value} onChange={onChange} />
  </label>
);

const colorField = (
  label: string,
  value: string,
  onChange: (next: string) => void
) => (
  <label className="inspector-field">
    <span>{label}</span>
    <input
      type="color"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
);

export function InspectorPanel() {
  const {
    room,
    furniture,
    doors,
    windows,
    selected,
    pendingFurniture,
    pendingDoor,
    pendingWindow,
    placingFurnitureId,
    placingFurniture,
    validationErrors,
  } = useSimulatorStore(
    useShallow((s) => ({
      room: s.room,
      furniture: s.furniture,
      doors: s.doors,
      windows: s.windows,
      selected: s.selectedEntity,
      pendingFurniture: s.pendingFurniture,
      pendingDoor: s.pendingDoor,
      pendingWindow: s.pendingWindow,
      placingFurnitureId: s.placingFurnitureId,
      placingFurniture: s.placingFurniture,
      validationErrors: s.validationErrors,
    }))
  );

  const {
    setRoom,
    startPlacementForFurniture,
    duplicateFurniture,
    setFurnitureLocked,
    updateFurniture,
    removeFurniture,
    updateDoor,
    removeDoor,
    updateWindow,
    removeWindow,
    updatePendingFurniture,
    commitPendingFurniture,
    updatePlacementFurniture,
    commitPlacementFurniture,
    cancelPlacementFurniture,
    updatePendingDoor,
    commitPendingDoor,
    updatePendingWindow,
    commitPendingWindow,
    cancelPending,
    commitHistory,
    attachToParent,
    detachFromParent,
  } = useSimulatorStore(
    useShallow((s) => ({
      setRoom: s.setRoom,
      startPlacementForFurniture: s.startPlacementForFurniture,
      duplicateFurniture: s.duplicateFurniture,
      setFurnitureLocked: s.setFurnitureLocked,
      updateFurniture: s.updateFurniture,
      removeFurniture: s.removeFurniture,
      updateDoor: s.updateDoor,
      removeDoor: s.removeDoor,
      updateWindow: s.updateWindow,
      removeWindow: s.removeWindow,
      updatePendingFurniture: s.updatePendingFurniture,
      commitPendingFurniture: s.commitPendingFurniture,
      updatePlacementFurniture: s.updatePlacementFurniture,
      commitPlacementFurniture: s.commitPlacementFurniture,
      cancelPlacementFurniture: s.cancelPlacementFurniture,
      updatePendingDoor: s.updatePendingDoor,
      commitPendingDoor: s.commitPendingDoor,
      updatePendingWindow: s.updatePendingWindow,
      commitPendingWindow: s.commitPendingWindow,
      cancelPending: s.cancelPending,
      commitHistory: s.commitHistory,
      attachToParent: s.attachToParent,
      detachFromParent: s.detachFromParent,
    }))
  );

  const updateRoom = (patch: Partial<Room>) => setRoom(patch);

  const selectedFurniture =
    selected?.kind === "furniture"
      ? furniture.find((item) => item.id === selected.id)
      : null;

  const selectedDoor =
    selected?.kind === "door" ? doors.find((d) => d.id === selected.id) : null;

  const selectedWindow =
    selected?.kind === "window"
      ? windows.find((w) => w.id === selected.id)
      : null;
  const placingOriginalFurniture = placingFurnitureId
    ? furniture.find((item) => item.id === placingFurnitureId)
    : null;

  const normalizeRotation = (angle: number) => ((angle % 360) + 360) % 360;

  const structure = useSimulatorStore((state) => state.structure);

  const rotateSelectedFurniture = (delta: number) => {
    if (!selectedFurniture) return;
    updateFurniture(selectedFurniture.id, {
      rotation: normalizeRotation(selectedFurniture.rotation + delta),
    });
    commitHistory();
  };

  const snapSelectedToWall = () => {
    if (!selectedFurniture) return;
    const snapped = snapFurnitureToNearestWall(selectedFurniture, structure, 2000, true);
    if (!snapped.snappedWallId) return;
    updateFurniture(selectedFurniture.id, {
      x: snapped.x,
      y: snapped.y,
      rotation: snapped.rotation,
    });
    commitHistory();
  };

  const rotatePendingFurniture = (delta: number) => {
    if (!pendingFurniture) return;
    updatePendingFurniture({
      rotation: normalizeRotation(pendingFurniture.rotation + delta),
    });
  };

  const rotatePlacingFurniture = (delta: number) => {
    if (!placingFurniture) return;
    updatePlacementFurniture({
      rotation: normalizeRotation(placingFurniture.rotation + delta),
    });
  };

  // Determine what to show
  const hasPending = pendingFurniture || pendingDoor || pendingWindow || placingFurniture;
  const showRoom = !hasPending && selected?.kind === "room";
  const showFurniture = !hasPending && selectedFurniture;
  const showDoor = !hasPending && selectedDoor;
  const showWindow = !hasPending && selectedWindow;
  const showEmpty = !hasPending && !selected;

  return (
    <div className="inspector-panel">
      {/* Placement Mode for Existing Furniture */}
      {placingFurniture && (
        <>
          <div>
            <p className="panel-kicker">배치 모드</p>
            <h2 className="panel-title">
              {placingOriginalFurniture?.name ?? placingFurniture.name}
            </h2>
          </div>
          <div className="inspector-grid">
            {numberField("X (mm)", Math.round(placingFurniture.x), (next) =>
              updatePlacementFurniture({ x: next })
            )}
            {numberField("Y (mm)", Math.round(placingFurniture.y), (next) =>
              updatePlacementFurniture({ y: next })
            )}
            {numberField("너비 (mm)", placingFurniture.width, (next) =>
              updatePlacementFurniture({ width: Math.max(next, 100) })
            )}
            {numberField("깊이 (mm)", placingFurniture.depth, (next) =>
              updatePlacementFurniture({ depth: Math.max(next, 100) })
            )}
            {numberField("높이 (mm)", placingFurniture.height, (next) =>
              updatePlacementFurniture({ height: Math.max(next, 100) })
            )}
            {numberField("회전 (도)", Math.round(placingFurniture.rotation), (next) =>
              updatePlacementFurniture({ rotation: normalizeRotation(next) })
            )}
            {colorField("색상", placingFurniture.color ?? DEFAULT_FURNITURE_COLOR, (next) =>
              updatePlacementFurniture({ color: next })
            )}
            {isMonitorType(placingFurniture.type) &&
              numberField(
                "모니터 인치",
                Math.round(
                  (placingFurniture.monitorInches ??
                    defaultMonitorInches(
                      placingFurniture.type,
                      placingFurniture.name,
                      placingFurniture.width,
                      placingFurniture.depth,
                      placingFurniture.height,
                    )) * 10,
                ) / 10,
                (next) => {
                  updatePlacementFurniture({ monitorInches: Math.max(next, 10) });
                },
              )}
          </div>
          {isMonitorType(placingFurniture.type) && (
            <button
              type="button"
              onClick={() =>
                updatePlacementFurniture({ pivoted: !placingFurniture.pivoted })
              }
              style={{
                marginTop: "0.5rem",
                padding: "0.5rem 0.75rem",
                background: placingFurniture.pivoted ? "#4A90E2" : "#ddd",
                color: placingFurniture.pivoted ? "white" : "#333",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                width: "100%",
              }}
            >
              피벗 전환 {placingFurniture.pivoted ? "(세로)" : "(가로)"}
            </button>
          )}
          <div className="inspector-rotate-actions">
            <button type="button" onClick={() => rotatePlacingFurniture(-15)}>
              -15°
            </button>
            <button type="button" onClick={() => rotatePlacingFurniture(15)}>
              +15°
            </button>
            <button type="button" onClick={() => rotatePlacingFurniture(-90)}>
              -90°
            </button>
            <button type="button" onClick={() => rotatePlacingFurniture(90)}>
              +90°
            </button>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
            <button
              onClick={commitPlacementFurniture}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#1f8f4f",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              배치하기
            </button>
            <button
              onClick={cancelPlacementFurniture}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#6c757d",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              취소
            </button>
          </div>
        </>
      )}

      {/* Pending Furniture */}
      {pendingFurniture && (
        <>
          <div>
            <p className="panel-kicker">추가 대기 중</p>
            <h2 className="panel-title">{pendingFurniture.name}</h2>
          </div>
          <div className="inspector-grid">
            {numberField("X (mm)", Math.round(pendingFurniture.x), (next) =>
              updatePendingFurniture({ x: next })
            )}
            {numberField("Y (mm)", Math.round(pendingFurniture.y), (next) =>
              updatePendingFurniture({ y: next })
            )}
            {numberField("너비 (mm)", pendingFurniture.width, (next) =>
              updatePendingFurniture({ width: Math.max(next, 100) })
            )}
            {numberField("깊이 (mm)", pendingFurniture.depth, (next) =>
              updatePendingFurniture({ depth: Math.max(next, 100) })
            )}
            {numberField("높이 (mm)", pendingFurniture.height, (next) =>
              updatePendingFurniture({ height: Math.max(next, 100) })
            )}
            {numberField("회전 (도)", Math.round(pendingFurniture.rotation), (next) =>
              updatePendingFurniture({ rotation: normalizeRotation(next) })
            )}
            {colorField("색상", pendingFurniture.color ?? DEFAULT_FURNITURE_COLOR, (next) =>
              updatePendingFurniture({ color: next })
            )}
            {isMonitorType(pendingFurniture.type) &&
              numberField(
                "모니터 인치",
                Math.round(
                  (pendingFurniture.monitorInches ??
                    defaultMonitorInches(
                      pendingFurniture.type,
                      pendingFurniture.name,
                      pendingFurniture.width,
                      pendingFurniture.depth,
                      pendingFurniture.height,
                    )) * 10,
                ) / 10,
                (next) => {
                  updatePendingFurniture({ monitorInches: Math.max(next, 10) });
                },
              )}
          </div>
          {isMonitorType(pendingFurniture.type) && (
            <button
              type="button"
              onClick={() =>
                updatePendingFurniture({ pivoted: !pendingFurniture.pivoted })
              }
              style={{
                marginTop: "0.5rem",
                padding: "0.5rem 0.75rem",
                background: pendingFurniture.pivoted ? "#4A90E2" : "#ddd",
                color: pendingFurniture.pivoted ? "white" : "#333",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                width: "100%",
              }}
            >
              피벗 전환 {pendingFurniture.pivoted ? "(세로)" : "(가로)"}
            </button>
          )}
          <div className="inspector-rotate-actions">
            <button type="button" onClick={() => rotatePendingFurniture(-15)}>
              -15°
            </button>
            <button type="button" onClick={() => rotatePendingFurniture(15)}>
              +15°
            </button>
            <button type="button" onClick={() => rotatePendingFurniture(-90)}>
              -90°
            </button>
            <button type="button" onClick={() => rotatePendingFurniture(90)}>
              +90°
            </button>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
            <button
              onClick={commitPendingFurniture}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#28a745",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              추가
            </button>
            <button
              onClick={cancelPending}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#6c757d",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              취소
            </button>
          </div>
        </>
      )}

      {/* Pending Door */}
      {pendingDoor && (
        <>
          <div>
            <p className="panel-kicker">추가 대기 중</p>
            <h2 className="panel-title">{wallLabels[pendingDoor.wall]} 벽의 문</h2>
          </div>
          <div style={{ marginTop: "1rem" }}>
            <label style={{ display: "block", marginBottom: "0.5rem" }}>
              <span>문 타입:</span>
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() => updatePendingDoor({ doorType: "swing" })}
                style={{
                  flex: 1,
                  padding: "0.5rem",
                  background: pendingDoor.doorType === "swing" ? "#4A90E2" : "#ddd",
                  color: pendingDoor.doorType === "swing" ? "white" : "#333",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                여닫이문
              </button>
              <button
                onClick={() => updatePendingDoor({ doorType: "sliding" })}
                style={{
                  flex: 1,
                  padding: "0.5rem",
                  background: pendingDoor.doorType === "sliding" ? "#4A90E2" : "#ddd",
                  color: pendingDoor.doorType === "sliding" ? "white" : "#333",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                미닫이문
              </button>
            </div>
          </div>
          <div className="inspector-grid">
            {numberField("위치 (mm)", Math.round(pendingDoor.offset), (next) =>
              updatePendingDoor({ offset: next })
            )}
            {numberField("너비 (mm)", pendingDoor.width, (next) =>
              updatePendingDoor({ width: Math.max(next, 500) })
            )}
            {numberField("높이 (mm)", pendingDoor.height, (next) =>
              updatePendingDoor({ height: Math.max(next, 1800) })
            )}
            {pendingDoor.doorType === "swing" && numberField("개폐 각도 (도)", pendingDoor.openAngle, (next) =>
              updatePendingDoor({ openAngle: Math.max(0, Math.min(120, next)) })
            )}
            {colorField("문 색상", pendingDoor.color ?? "#654321", (next) =>
              updatePendingDoor({ color: next })
            )}
          </div>
          {pendingDoor.doorType === "swing" && (
            <>
              <div style={{ marginTop: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>
                  <span>경첩:</span>
                </label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => updatePendingDoor({ hinge: "left" })}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background: pendingDoor.hinge === "left" ? "#4A90E2" : "#ddd",
                      color: pendingDoor.hinge === "left" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    왼쪽
                  </button>
                  <button
                    onClick={() => updatePendingDoor({ hinge: "right" })}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background: pendingDoor.hinge === "right" ? "#4A90E2" : "#ddd",
                      color: pendingDoor.hinge === "right" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    오른쪽
                  </button>
                </div>
              </div>
              <div style={{ marginTop: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>
                  <span>열림 방향:</span>
                </label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => updatePendingDoor({ swing: "inward" })}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background: pendingDoor.swing === "inward" ? "#4A90E2" : "#ddd",
                      color: pendingDoor.swing === "inward" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    안쪽
                  </button>
                  <button
                    onClick={() => updatePendingDoor({ swing: "outward" })}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background: pendingDoor.swing === "outward" ? "#4A90E2" : "#ddd",
                      color: pendingDoor.swing === "outward" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    바깥쪽
                  </button>
                </div>
              </div>
            </>
          )}
          {pendingDoor.doorType === "sliding" && (
            <div style={{ marginTop: "1rem" }}>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>
                <span>슬라이드 방향:</span>
              </label>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  onClick={() => updatePendingDoor({ slideDirection: "left" })}
                  style={{
                    flex: 1,
                    padding: "0.5rem",
                    background: pendingDoor.slideDirection === "left" ? "#4A90E2" : "#ddd",
                    color: pendingDoor.slideDirection === "left" ? "white" : "#333",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  왼쪽
                </button>
                <button
                  onClick={() => updatePendingDoor({ slideDirection: "right" })}
                  style={{
                    flex: 1,
                    padding: "0.5rem",
                    background: pendingDoor.slideDirection === "right" ? "#4A90E2" : "#ddd",
                    color: pendingDoor.slideDirection === "right" ? "white" : "#333",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  오른쪽
                </button>
              </div>
            </div>
          )}
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
            <button
              onClick={commitPendingDoor}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#28a745",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              추가
            </button>
            <button
              onClick={cancelPending}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#6c757d",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              취소
            </button>
          </div>
        </>
      )}

      {/* Pending Window */}
      {pendingWindow && (
        <>
          <div>
            <p className="panel-kicker">추가 대기 중</p>
            <h2 className="panel-title">{wallLabels[pendingWindow.wall]} 벽의 창문</h2>
          </div>
          <div className="inspector-grid">
            {numberField("위치 (mm)", Math.round(pendingWindow.offset), (next) =>
              updatePendingWindow({ offset: next })
            )}
            {numberField("너비 (mm)", pendingWindow.width, (next) =>
              updatePendingWindow({ width: Math.max(next, 300) })
            )}
            {numberField("높이 (mm)", pendingWindow.height, (next) =>
              updatePendingWindow({ height: Math.max(next, 300) })
            )}
            {numberField("창턱 높이 (mm)", pendingWindow.sillHeight, (next) =>
              updatePendingWindow({ sillHeight: Math.max(next, 0) })
            )}
          </div>
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
            <button
              onClick={commitPendingWindow}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#28a745",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              추가
            </button>
            <button
              onClick={cancelPending}
              style={{
                flex: 1,
                padding: "0.75rem 1rem",
                background: "#6c757d",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              취소
            </button>
          </div>
        </>
      )}

      {/* Room Settings */}
      {showRoom && (
        <>
          <div>
            <p className="panel-kicker">속성</p>
            <h2 className="panel-title">방 설정</h2>
          </div>
          <div className="inspector-grid">
            {numberField("너비 (mm)", room.width, (next) =>
              updateRoom({ width: Math.max(next, 1000) })
            )}
            {numberField("높이 (mm)", room.height, (next) =>
              updateRoom({ height: Math.max(next, 1000) })
            )}
            {numberField("벽 두께 (mm)", room.wallThickness, (next) =>
              updateRoom({ wallThickness: Math.max(next, 50) })
            )}
            {numberField("천장 높이 (mm)", room.ceilingHeight, (next) =>
              updateRoom({ ceilingHeight: Math.max(next, 2000) })
            )}
            {numberField("격자 크기 (mm)", room.gridSize, (next) =>
              updateRoom({ gridSize: Math.max(next, 50) })
            )}
            {colorField("벽 색상", room.wallColor ?? "#b0b0b0", (next) =>
              updateRoom({ wallColor: next })
            )}
            {colorField("바닥 색상", room.floorColor ?? "#c4a882", (next) =>
              updateRoom({ floorColor: next })
            )}
          </div>
          <div className="inspector-toggle">
            <span>격자 스냅</span>
            <button
              className={room.snapEnabled ? "toggle-on" : "toggle-off"}
              onClick={() => updateRoom({ snapEnabled: !room.snapEnabled })}
            >
              {room.snapEnabled ? "활성화" : "비활성화"}
            </button>
          </div>
        </>
      )}

      {/* Selected Furniture */}
      {showFurniture && selectedFurniture && (
        <>
          <div>
            <p className="panel-kicker">선택됨</p>
            <h2 className="panel-title">{selectedFurniture.name}</h2>
            {!selectedFurniture.locked && (
              <p className="panel-subtitle">더블클릭 또는 아래 버튼으로 배치 모드로 전환</p>
            )}
          </div>
          <div className="inspector-rotate-actions inspector-item-actions">
            <button
              type="button"
              title="Ctrl/Cmd + D"
              onClick={() => duplicateFurniture(selectedFurniture.id)}
            >
              복제
            </button>
            <button
              type="button"
              aria-pressed={!!selectedFurniture.locked}
              onClick={() =>
                setFurnitureLocked(selectedFurniture.id, !selectedFurniture.locked)
              }
            >
              {selectedFurniture.locked ? "잠금 해제" : "잠금"}
            </button>
          </div>
          {selectedFurniture.locked ? (
            <p className="panel-subtitle">
              잠긴 가구는 옮기거나 크기를 바꾸거나 삭제할 수 없습니다. 고치려면 잠금을 푸세요.
            </p>
          ) : (
            <>
            <button
              type="button"
              onClick={() => startPlacementForFurniture(selectedFurniture.id)}
              style={{
                marginTop: "0.5rem",
                padding: "0.5rem 0.75rem",
                background: "#4A90E2",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              배치 모드로 전환
            </button>
            <div className="inspector-grid">
              {numberField("X (mm)", Math.round(selectedFurniture.x), (next) => {
                updateFurniture(selectedFurniture.id, { x: next });
                commitHistory();
              })}
              {numberField("Y (mm)", Math.round(selectedFurniture.y), (next) => {
                updateFurniture(selectedFurniture.id, { y: next });
                commitHistory();
              })}
              {numberField("너비 (mm)", selectedFurniture.width, (next) => {
                updateFurniture(selectedFurniture.id, {
                  width: Math.max(next, 100),
                });
                commitHistory();
              })}
              {numberField("깊이 (mm)", selectedFurniture.depth, (next) => {
                updateFurniture(selectedFurniture.id, {
                  depth: Math.max(next, 100),
                });
                commitHistory();
              })}
              {numberField("높이 (mm)", selectedFurniture.height, (next) => {
                updateFurniture(selectedFurniture.id, {
                  height: Math.max(next, 100),
                });
                commitHistory();
              })}
              {numberField(
                "회전 (도)",
                Math.round(selectedFurniture.rotation),
                (next) => {
                  updateFurniture(selectedFurniture.id, { rotation: normalizeRotation(next) });
                  commitHistory();
                }
              )}
              {colorField("색상", selectedFurniture.color ?? DEFAULT_FURNITURE_COLOR, (next) => {
                updateFurniture(selectedFurniture.id, { color: next });
                commitHistory();
              })}
              {isMonitorType(selectedFurniture.type) &&
                numberField(
                  "모니터 인치",
                  Math.round(
                    (selectedFurniture.monitorInches ??
                      defaultMonitorInches(
                        selectedFurniture.type,
                        selectedFurniture.name,
                        selectedFurniture.width,
                        selectedFurniture.depth,
                        selectedFurniture.height,
                      )) * 10,
                  ) / 10,
                  (next) => {
                    updateFurniture(selectedFurniture.id, { monitorInches: Math.max(next, 10) });
                    commitHistory();
                  },
                )}
            </div>
            {isMonitorType(selectedFurniture.type) && (
              <button
                type="button"
                onClick={() => {
                  updateFurniture(selectedFurniture.id, {
                    pivoted: !selectedFurniture.pivoted,
                  });
                  commitHistory();
                }}
                style={{
                  marginTop: "0.5rem",
                  padding: "0.5rem 0.75rem",
                  background: selectedFurniture.pivoted ? "#4A90E2" : "#ddd",
                  color: selectedFurniture.pivoted ? "white" : "#333",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  width: "100%",
                }}
              >
                피벗 전환 {selectedFurniture.pivoted ? "(세로)" : "(가로)"}
              </button>
            )}
            <div className="inspector-rotate-actions">
              <button type="button" onClick={() => rotateSelectedFurniture(-15)}>
                -15°
              </button>
              <button type="button" onClick={() => rotateSelectedFurniture(15)}>
                +15°
              </button>
              <button type="button" onClick={() => rotateSelectedFurniture(-90)}>
                -90°
              </button>
              <button type="button" onClick={() => rotateSelectedFurniture(90)}>
                +90°
              </button>
              <button
                type="button"
                title="가장 가까운 벽면에 자동으로 밀착하고 방향을 정렬합니다."
                onClick={snapSelectedToWall}
              >
                벽에 밀착
              </button>
            </div>
            {/* Attachment UI for monitor types */}
            {isAttachableType(selectedFurniture.type) && !selectedFurniture.parentId && (
              <div style={{ marginTop: "1rem" }}>
                <p style={{ fontSize: "0.875rem", color: "#666", marginBottom: "0.5rem" }}>
                  부착 가능한 책상:
                </p>
                {furniture
                  .filter((f) => isParentType(f.type) && !f.parentId)
                  .map((desk) => (
                    <button
                      key={desk.id}
                      onClick={() => attachToParent(selectedFurniture.id, desk.id)}
                      style={{
                        display: "block",
                        width: "100%",
                        marginBottom: "0.25rem",
                        padding: "0.5rem 0.75rem",
                        background: "#e67e22",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "0.875rem",
                      }}
                    >
                      {desk.name}에 부착
                    </button>
                  ))}
                {furniture.filter((f) => isParentType(f.type) && !f.parentId).length === 0 && (
                  <p style={{ fontSize: "0.8rem", color: "#999" }}>배치된 책상이 없습니다</p>
                )}
              </div>
            )}
            {isAttachableType(selectedFurniture.type) && selectedFurniture.parentId && (
              <div style={{ marginTop: "1rem" }}>
                <p style={{ fontSize: "0.875rem", color: "#e67e22", marginBottom: "0.5rem" }}>
                  {furniture.find((f) => f.id === selectedFurniture.parentId)?.name ?? "알 수 없음"}에 부착됨
                </p>
                <button
                  onClick={() => detachFromParent(selectedFurniture.id)}
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    background: "#95a5a6",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                    fontSize: "0.875rem",
                  }}
                >
                  분리
                </button>
              </div>
            )}
            {/* Attached items list for parent types */}
            {isParentType(selectedFurniture.type) && (() => {
              const children = getChildren(selectedFurniture.id, furniture);
              if (children.length === 0) return null;
              return (
                <div style={{ marginTop: "1rem" }}>
                  <p style={{ fontSize: "0.875rem", color: "#666", marginBottom: "0.5rem" }}>
                    부착된 아이템:
                  </p>
                  {children.map((child) => (
                    <div
                      key={child.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "0.25rem",
                        padding: "0.4rem 0.5rem",
                        background: "#fef3e2",
                        borderRadius: "4px",
                        border: "1px solid #e67e22",
                      }}
                    >
                      <span style={{ fontSize: "0.85rem", color: "#333" }}>{child.name}</span>
                      <button
                        onClick={() => detachFromParent(child.id)}
                        style={{
                          padding: "0.2rem 0.5rem",
                          background: "#95a5a6",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        분리
                      </button>
                    </div>
                  ))}
                </div>
              );
            })()}
            <button
              className="inspector-delete"
              onClick={() => removeFurniture(selectedFurniture.id)}
              style={{
                marginTop: "1rem",
                padding: "0.5rem 1rem",
                background: "#dc3545",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            >
              가구 삭제
            </button>
            </>
          )}
        </>
      )}

      {/* Selected Door */}
      {showDoor && selectedDoor && (
        <>
          <div>
            <p className="panel-kicker">선택됨</p>
            <h2 className="panel-title">{wallLabels[selectedDoor.wall]} 벽의 문</h2>
          </div>
          <div style={{ marginTop: "1rem" }}>
            <label style={{ display: "block", marginBottom: "0.5rem" }}>
              <span>문 타입:</span>
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() => {
                  updateDoor(selectedDoor.id, { doorType: "swing" });
                  commitHistory();
                }}
                style={{
                  flex: 1,
                  padding: "0.5rem",
                  background: selectedDoor.doorType === "swing" ? "#4A90E2" : "#ddd",
                  color: selectedDoor.doorType === "swing" ? "white" : "#333",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                여닫이문
              </button>
              <button
                onClick={() => {
                  updateDoor(selectedDoor.id, { doorType: "sliding" });
                  commitHistory();
                }}
                style={{
                  flex: 1,
                  padding: "0.5rem",
                  background: selectedDoor.doorType === "sliding" ? "#4A90E2" : "#ddd",
                  color: selectedDoor.doorType === "sliding" ? "white" : "#333",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                미닫이문
              </button>
            </div>
          </div>
          <div className="inspector-grid">
            {numberField("위치 (mm)", Math.round(selectedDoor.offset), (next) => {
              updateDoor(selectedDoor.id, { offset: next });
              commitHistory();
            })}
            {numberField("너비 (mm)", selectedDoor.width, (next) => {
              updateDoor(selectedDoor.id, { width: Math.max(next, 500) });
              commitHistory();
            })}
            {numberField("높이 (mm)", selectedDoor.height, (next) => {
              updateDoor(selectedDoor.id, { height: Math.max(next, 1800) });
              commitHistory();
            })}
            {selectedDoor.doorType === "swing" && numberField("개폐 각도 (도)", selectedDoor.openAngle, (next) => {
              updateDoor(selectedDoor.id, {
                openAngle: Math.max(0, Math.min(120, next)),
              });
            })}
            {colorField("문 색상", selectedDoor.color ?? "#654321", (next) => {
              updateDoor(selectedDoor.id, { color: next });
              commitHistory();
            })}
          </div>
          {selectedDoor.doorType === "swing" && (
            <>
              <div style={{ marginTop: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>
                  <span>경첩:</span>
                </label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => {
                      updateDoor(selectedDoor.id, { hinge: "left" });
                      commitHistory();
                    }}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background: selectedDoor.hinge === "left" ? "#4A90E2" : "#ddd",
                      color: selectedDoor.hinge === "left" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    왼쪽
                  </button>
                  <button
                    onClick={() => {
                      updateDoor(selectedDoor.id, { hinge: "right" });
                      commitHistory();
                    }}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background: selectedDoor.hinge === "right" ? "#4A90E2" : "#ddd",
                      color: selectedDoor.hinge === "right" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    오른쪽
                  </button>
                </div>
              </div>
              <div style={{ marginTop: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>
                  <span>열림 방향:</span>
                </label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => {
                      updateDoor(selectedDoor.id, { swing: "inward" });
                      commitHistory();
                    }}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background:
                        selectedDoor.swing === "inward" ? "#4A90E2" : "#ddd",
                      color: selectedDoor.swing === "inward" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    안쪽
                  </button>
                  <button
                    onClick={() => {
                      updateDoor(selectedDoor.id, { swing: "outward" });
                      commitHistory();
                    }}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      background:
                        selectedDoor.swing === "outward" ? "#4A90E2" : "#ddd",
                      color: selectedDoor.swing === "outward" ? "white" : "#333",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    바깥쪽
                  </button>
                </div>
              </div>
            </>
          )}
          {selectedDoor.doorType === "sliding" && (
            <div style={{ marginTop: "1rem" }}>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>
                <span>슬라이드 방향:</span>
              </label>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  onClick={() => {
                    updateDoor(selectedDoor.id, { slideDirection: "left" });
                    commitHistory();
                  }}
                  style={{
                    flex: 1,
                    padding: "0.5rem",
                    background: selectedDoor.slideDirection === "left" ? "#4A90E2" : "#ddd",
                    color: selectedDoor.slideDirection === "left" ? "white" : "#333",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  왼쪽
                </button>
                <button
                  onClick={() => {
                    updateDoor(selectedDoor.id, { slideDirection: "right" });
                    commitHistory();
                  }}
                  style={{
                    flex: 1,
                    padding: "0.5rem",
                    background: selectedDoor.slideDirection === "right" ? "#4A90E2" : "#ddd",
                    color: selectedDoor.slideDirection === "right" ? "white" : "#333",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  오른쪽
                </button>
              </div>
            </div>
          )}
          <button
            className="inspector-delete"
            onClick={() => removeDoor(selectedDoor.id)}
            style={{
              marginTop: "1rem",
              padding: "0.5rem 1rem",
              background: "#dc3545",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              width: "100%",
            }}
          >
            문 삭제
          </button>
        </>
      )}

      {/* Selected Window */}
      {showWindow && selectedWindow && (
        <>
          <div>
            <p className="panel-kicker">선택됨</p>
            <h2 className="panel-title">{wallLabels[selectedWindow.wall]} 벽의 창문</h2>
          </div>
          <div className="inspector-grid">
            {numberField("위치 (mm)", Math.round(selectedWindow.offset), (next) => {
              updateWindow(selectedWindow.id, { offset: next });
              commitHistory();
            })}
            {numberField("너비 (mm)", selectedWindow.width, (next) => {
              updateWindow(selectedWindow.id, { width: Math.max(next, 300) });
              commitHistory();
            })}
            {numberField("높이 (mm)", selectedWindow.height, (next) => {
              updateWindow(selectedWindow.id, { height: Math.max(next, 300) });
              commitHistory();
            })}
            {numberField("창턱 높이 (mm)", selectedWindow.sillHeight, (next) => {
              updateWindow(selectedWindow.id, { sillHeight: Math.max(next, 0) });
              commitHistory();
            })}
          </div>
          <button
            className="inspector-delete"
            onClick={() => removeWindow(selectedWindow.id)}
            style={{
              marginTop: "1rem",
              padding: "0.5rem 1rem",
              background: "#dc3545",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              width: "100%",
            }}
          >
            창문 삭제
          </button>
        </>
      )}

      {/* Empty State */}
      {showEmpty && (
        <div className="inspector-selected">
          <p className="panel-kicker">속성</p>
          <p className="panel-subtitle">선택된 항목이 없습니다</p>
        </div>
      )}

      {validationErrors.length > 0 && (
        <div
          style={{
            marginTop: "1rem",
            padding: "0.75rem",
            background: "#ffebee",
            border: "1px solid #ef5350",
            borderRadius: "4px",
            color: "#c62828",
            fontSize: "0.875rem",
          }}
        >
          {validationErrors.map((error, i) => (
            <div key={i}>{error}</div>
          ))}
        </div>
      )}
    </div>
  );
}
