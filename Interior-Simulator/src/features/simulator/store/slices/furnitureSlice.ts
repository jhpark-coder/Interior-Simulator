import type { StateCreator } from "zustand";
import type { FurnitureItem, FurnitureType, Room } from "../../types";
import type { SimulatorState } from "../useSimulatorStore";
import { FURNITURE_CATALOG, DEFAULT_FURNITURE_COLOR } from "../../constants";
import {
  checkCollisionWithOthers,
  constrainToRoom,
  computeChildWorldPos,
  computeAttachOffset,
  getChildren,
  buildAttachmentExcludeIds,
  isAttachableType,
  findOverlappingParent,
  snapToParentEdge,
  inferCategoryFromType,
  validateFurnitureInStructure,
  defaultFurnitureCenter,
  type FurnitureFootprint,
} from "../../utils";
import { createId } from "../createId";
import { pushSnapshotFromState } from "./historySlice";
import {
  planRoomSetPlacement,
  type RoomFurnitureSetId,
} from "../../domain/scenario/roomSets";

type PendingFurniture = Omit<FurnitureItem, "id">;
type PendingFurniturePreset = Partial<
  Pick<PendingFurniture, "name" | "category" | "width" | "depth" | "height" | "rotation" | "locked" | "color">
>;

const FURNITURE_COLLISION_ERROR = "이 위치에는 가구를 배치할 수 없습니다. 다른 가구와 겹칩니다.";

const FURNITURE_OUTSIDE_STRUCTURE_ERROR =
  "가구가 집 구조 바깥에 있습니다. 방 내부로 옮겨 주세요.";
const FURNITURE_CROSSES_WALL_ERROR =
  "가구가 벽을 가로지릅니다. 문이나 열린 통로를 이용해 배치해 주세요.";
export const FURNITURE_LOCKED_ERROR =
  "잠긴 가구입니다. 잠금을 풀어야 옮기거나 삭제할 수 있습니다.";
export const FURNITURE_DUPLICATE_NO_SPACE_ERROR =
  "복제한 가구를 놓을 빈 자리를 찾지 못했습니다. 주변을 비우거나 직접 옮겨 주세요.";

// 복제본은 원본 주변을 300mm 간격으로 넓혀 가며 벽·다른 가구와 겹치지 않는 첫 자리에 둔다.
const DUPLICATE_STEP_MM = 300;
const DUPLICATE_MAX_RINGS = 6;
const DUPLICATE_DIRECTIONS = [
  [1, 1],
  [1, 0],
  [0, 1],
  [-1, 1],
  [1, -1],
  [-1, 0],
  [0, -1],
  [-1, -1],
] as const;

function placementError(
  item: FurnitureItem,
  structure: SimulatorState["structure"]
): string | null {
  const result = validateFurnitureInStructure(item, structure);
  if (result.valid) return null;
  return result.reason === "crosses-wall"
    ? FURNITURE_CROSSES_WALL_ERROR
    : FURNITURE_OUTSIDE_STRUCTURE_ERROR;
}

function defaultCenter(
  structure: SimulatorState["structure"],
  room: Room,
  footprint?: FurnitureFootprint
) {
  return defaultFurnitureCenter(
    structure,
    {
      x: room.width / 2,
      y: room.height / 2,
    },
    footprint
  );
}

function createFurnitureItem(
  type: FurnitureType,
  center: { x: number; y: number },
  overrides: Partial<FurnitureItem> = {}
): FurnitureItem {
  const template = FURNITURE_CATALOG[type];
  const baseX = center.x - template.width / 2;
  const baseY = center.y - template.depth / 2;
  const category = inferCategoryFromType(type);
  return {
    id: createId(),
    type,
    category,
    name: template.label,
    x: baseX,
    y: baseY,
    width: template.width,
    depth: template.depth,
    height: template.height,
    rotation: 0,
    color: DEFAULT_FURNITURE_COLOR,
    zIndex: 0,
    locked: false,
    ...overrides,
  };
}

export type FurnitureSliceState = {
  furniture: FurnitureItem[];
  pendingFurniture: PendingFurniture | null;
  placingFurnitureId: string | null;
  placingFurniture: PendingFurniture | null;
  setPendingFurniture: (type: FurnitureType, preset?: PendingFurniturePreset) => void;
  updatePendingFurniture: (patch: Partial<PendingFurniture>) => void;
  commitPendingFurniture: () => void;
  startPlacementForFurniture: (id: string) => void;
  updatePlacementFurniture: (patch: Partial<PendingFurniture>) => void;
  commitPlacementFurniture: () => void;
  cancelPlacementFurniture: () => void;
  cancelPending: () => void;
  addFurniture: (type: FurnitureType, overrides?: Partial<FurnitureItem>) => void;
  applyRoomSet: (setId: RoomFurnitureSetId) => {
    placedCount: number;
    skippedCount: number;
    roomName: string | null;
  };
  updateFurniture: (id: string, patch: Partial<FurnitureItem>) => void;
  removeFurniture: (id: string) => void;
  /** 비어 있는 주변 자리에 복제해 선택한다. 자리가 없으면 null. */
  duplicateFurniture: (id: string) => string | null;
  setFurnitureLocked: (id: string, locked: boolean) => void;
  attachToParent: (childId: string, parentId: string) => void;
  detachFromParent: (childId: string) => void;
};

export const createFurnitureSlice: StateCreator<
  SimulatorState,
  [],
  [],
  FurnitureSliceState
> = (set, get) => ({
  furniture: [],
  pendingFurniture: null,
  placingFurnitureId: null,
  placingFurniture: null,

  setPendingFurniture: (type, preset) => {
    const { room, structure } = get();
    const template = FURNITURE_CATALOG[type];
    const width = preset?.width ?? template.width;
    const depth = preset?.depth ?? template.depth;
    const height = preset?.height ?? template.height;
    const rotation = preset?.rotation ?? 0;
    const center = defaultCenter(structure, room, { width, depth, rotation });
    const baseX = center.x - width / 2;
    const baseY = center.y - depth / 2;
    const category = preset?.category ?? inferCategoryFromType(type);

    set({
      pendingFurniture: {
        type,
        category,
        name: preset?.name ?? template.label,
        x: baseX,
        y: baseY,
        width,
        depth,
        height,
        rotation,
        color: preset?.color ?? DEFAULT_FURNITURE_COLOR,
        zIndex: 0,
        locked: preset?.locked ?? false,
      },
      pendingDoor: null,
      pendingWindow: null,
      placingFurnitureId: null,
      placingFurniture: null,
      selectedEntity: null,
    });
  },

  updatePendingFurniture: (patch) =>
    set((state) => ({
      pendingFurniture: state.pendingFurniture
        ? { ...state.pendingFurniture, ...patch }
        : null,
      // 이전 위치에서 난 배치 오류가 새 위치에 남아 보이지 않게 한다.
      validationErrors:
        state.validationErrors.length > 0 ? [] : state.validationErrors,
    })),

  commitPendingFurniture: () => {
    const { pendingFurniture, furniture, structure } = get();
    if (!pendingFurniture) return;

    const item: FurnitureItem = { ...pendingFurniture, id: createId() };

    if (isAttachableType(item.type)) {
      const parent = findOverlappingParent(item, furniture);
      if (parent) {
        const childCx = item.x + item.width / 2;
        const childCy = item.y + item.depth / 2;
        const snapped = snapToParentEdge(item, parent, childCx, childCy);
        item.x = snapped.x;
        item.y = snapped.y;
        item.parentId = parent.id;
        const offset = computeAttachOffset(item, parent);
        item.attachOffsetX = offset.attachOffsetX;
        item.attachOffsetY = offset.attachOffsetY;
      }
    }

    const excludeIds = new Set<string>();
    if (item.parentId) {
      excludeIds.add(item.parentId);
      for (const f of furniture) {
        if (f.parentId === item.parentId) excludeIds.add(f.id);
      }
    }

    if (checkCollisionWithOthers(item, furniture, excludeIds)) {
      set({ validationErrors: [FURNITURE_COLLISION_ERROR] });
      return;
    }

    const structureError = placementError(item, structure);
    if (structureError) {
      set({ validationErrors: [structureError] });
      return;
    }

    const { past, future } = pushSnapshotFromState(get);
    set({
      furniture: [...furniture, item],
      pendingFurniture: null,
      selectedEntity: { kind: "furniture", id: item.id },
      historyPast: past,
      historyFuture: future,
      validationErrors: [],
    });
  },

  startPlacementForFurniture: (id) => {
    const { furniture } = get();
    const target = furniture.find((item) => item.id === id);
    if (!target) return;
    if (target.locked) {
      set({
        selectedEntity: { kind: "furniture", id },
        validationErrors: [FURNITURE_LOCKED_ERROR],
      });
      return;
    }
    const { id: _targetId, ...draft } = target;
    set({
      pendingFurniture: null,
      pendingDoor: null,
      pendingWindow: null,
      placingFurnitureId: id,
      placingFurniture: draft,
      selectedEntity: { kind: "furniture", id },
      validationErrors: [],
    });
  },

  updatePlacementFurniture: (patch) =>
    set((state) => ({
      placingFurniture: state.placingFurniture
        ? { ...state.placingFurniture, ...patch }
        : null,
    })),

  commitPlacementFurniture: () => {
    const { placingFurnitureId, placingFurniture, furniture, room, structure } = get();
    if (!placingFurnitureId || !placingFurniture) return;

    const item: FurnitureItem = { ...placingFurniture, id: placingFurnitureId };
    const constrained = constrainToRoom(item, room);
    item.x = constrained.x;
    item.y = constrained.y;

    if (isAttachableType(item.type) && !item.parentId) {
      const otherFurniture = furniture.filter((f) => f.id !== placingFurnitureId);
      const parent = findOverlappingParent(item, otherFurniture);
      if (parent) {
        const childCx = item.x + item.width / 2;
        const childCy = item.y + item.depth / 2;
        const snapped = snapToParentEdge(item, parent, childCx, childCy);
        item.x = snapped.x;
        item.y = snapped.y;
        item.parentId = parent.id;
        const offset = computeAttachOffset(item, parent);
        item.attachOffsetX = offset.attachOffsetX;
        item.attachOffsetY = offset.attachOffsetY;
      }
    }

    const excludeIds = buildAttachmentExcludeIds(placingFurnitureId, furniture);
    if (item.parentId) {
      excludeIds.add(item.parentId);
      for (const f of furniture) {
        if (f.parentId === item.parentId) excludeIds.add(f.id);
      }
    }

    if (checkCollisionWithOthers(item, furniture, excludeIds)) {
      set({ validationErrors: [FURNITURE_COLLISION_ERROR] });
      return;
    }

    const structureError = placementError(item, structure);
    if (structureError) {
      set({ validationErrors: [structureError] });
      return;
    }

    if (item.parentId) {
      const parent = furniture.find((f) => f.id === item.parentId);
      if (parent) {
        const offset = computeAttachOffset(item, parent);
        item.attachOffsetX = offset.attachOffsetX;
        item.attachOffsetY = offset.attachOffsetY;
      }
    }

    const { past, future } = pushSnapshotFromState(get);

    let updatedFurniture = furniture.map((existing) =>
      existing.id === placingFurnitureId ? item : existing
    );

    if (!item.parentId) {
      const children = getChildren(placingFurnitureId, updatedFurniture);
      if (children.length > 0) {
        updatedFurniture = updatedFurniture.map((f) => {
          if (f.parentId !== placingFurnitureId) return f;
          const worldPos = computeChildWorldPos(
            f.attachOffsetX ?? 0,
            f.attachOffsetY ?? 0,
            item
          );
          return { ...f, x: worldPos.x - f.width / 2, y: worldPos.y - f.depth / 2 };
        });
      }
    }

    set({
      furniture: updatedFurniture,
      placingFurnitureId: null,
      placingFurniture: null,
      selectedEntity: { kind: "furniture", id: placingFurnitureId },
      historyPast: past,
      historyFuture: future,
      validationErrors: [],
    });
  },

  cancelPlacementFurniture: () => {
    const { placingFurnitureId } = get();
    set((state) => ({
      placingFurnitureId: null,
      placingFurniture: null,
      selectedEntity:
        placingFurnitureId
          ? { kind: "furniture", id: placingFurnitureId }
          : state.selectedEntity,
      validationErrors: [],
    }));
  },

  cancelPending: () =>
    set({
      pendingFurniture: null,
      pendingDoor: null,
      pendingWindow: null,
      placingFurnitureId: null,
      placingFurniture: null,
    }),

  addFurniture: (type, overrides) => {
    const { room, structure } = get();
    const item = createFurnitureItem(
      type,
      defaultCenter(structure, room),
      overrides
    );
    const { past, future } = pushSnapshotFromState(get);
    set((state) => ({
      furniture: [...state.furniture, item],
      selectedEntity: { kind: "furniture", id: item.id },
      historyPast: past,
      historyFuture: future,
    }));
  },

  applyRoomSet: (setId) => {
    const { structure, furniture } = get();
    const plan = planRoomSetPlacement(setId, structure, furniture);
    if (plan.placed.length === 0) {
      return {
        placedCount: 0,
        skippedCount: plan.skippedCount,
        roomName: plan.roomName,
      };
    }

    const created: FurnitureItem[] = plan.placed.map((draft) => ({
      ...draft,
      id: createId(),
    }));
    const { past, future } = pushSnapshotFromState(get);
    set((state) => ({
      furniture: [...state.furniture, ...created],
      selectedEntity: { kind: "furniture", id: created[created.length - 1].id },
      historyPast: past,
      historyFuture: future,
      validationErrors: [],
    }));
    return {
      placedCount: created.length,
      skippedCount: plan.skippedCount,
      roomName: plan.roomName,
    };
  },

  updateFurniture: (id, patch) => {
    const { furniture, room, structure } = get();
    const needsPlacementValidation =
      patch.x !== undefined ||
      patch.y !== undefined ||
      patch.rotation !== undefined ||
      patch.width !== undefined ||
      patch.depth !== undefined;

    let placementRejected: string | null = null;
    const target = furniture.find((f) => f.id === id);
    if (!target) return;

    const excludeIds = buildAttachmentExcludeIds(id, furniture);

    let updatedFurniture = furniture.map((item) => {
      if (item.id !== id) return item;
      const candidate: FurnitureItem = { ...item, ...patch };

      if (!needsPlacementValidation) return candidate;

      const constrained = constrainToRoom(candidate, room);
      candidate.x = constrained.x;
      candidate.y = constrained.y;

      if (checkCollisionWithOthers(candidate, furniture, excludeIds)) {
        placementRejected = FURNITURE_COLLISION_ERROR;
        return item;
      }

      const structureError = placementError(candidate, structure);
      if (structureError) {
        placementRejected = structureError;
        return item;
      }

      return candidate;
    });

    if (!placementRejected && needsPlacementValidation) {
      const updated = updatedFurniture.find((f) => f.id === id)!;

      if (!updated.parentId) {
        const children = getChildren(id, updatedFurniture);
        if (children.length > 0) {
          updatedFurniture = updatedFurniture.map((f) => {
            if (f.parentId !== id) return f;
            const worldPos = computeChildWorldPos(
              f.attachOffsetX ?? 0,
              f.attachOffsetY ?? 0,
              updated
            );
            return { ...f, x: worldPos.x - f.width / 2, y: worldPos.y - f.depth / 2 };
          });
        }
      } else {
        const parent = updatedFurniture.find((f) => f.id === updated.parentId);
        if (parent) {
          const offset = computeAttachOffset(updated, parent);
          updatedFurniture = updatedFurniture.map((f) =>
            f.id === id ? { ...f, ...offset } : f
          );
        }
      }
    }

    set({
      furniture: updatedFurniture,
      validationErrors: placementRejected ? [placementRejected] : [],
    });
  },

  removeFurniture: (id) => {
    const { furniture } = get();
    const childIds = new Set(furniture.filter((f) => f.parentId === id).map((f) => f.id));
    const removeIds = new Set([id, ...childIds]);
    // 부착된 가구도 함께 지워지므로 그중 하나라도 잠겨 있으면 지우지 않는다.
    if (furniture.some((item) => removeIds.has(item.id) && item.locked)) {
      set({ validationErrors: [FURNITURE_LOCKED_ERROR] });
      return;
    }
    const { past, future } = pushSnapshotFromState(get);

    set((state) => ({
      furniture: state.furniture.filter((item) => !removeIds.has(item.id)),
      selectedEntity:
        state.selectedEntity?.kind === "furniture" && removeIds.has(state.selectedEntity.id)
          ? null
          : state.selectedEntity,
      placingFurnitureId: state.placingFurnitureId === id ? null : state.placingFurnitureId,
      placingFurniture: state.placingFurnitureId === id ? null : state.placingFurniture,
      historyPast: past,
      historyFuture: future,
    }));
  },

  duplicateFurniture: (id) => {
    const { furniture, structure } = get();
    const source = furniture.find((item) => item.id === id);
    if (!source) return null;
    const base: FurnitureItem = {
      ...structuredClone(source),
      id: createId(),
      locked: false,
      parentId: undefined,
      attachOffsetX: undefined,
      attachOffsetY: undefined,
    };
    for (let ring = 1; ring <= DUPLICATE_MAX_RINGS; ring += 1) {
      for (const [dx, dy] of DUPLICATE_DIRECTIONS) {
        const candidate: FurnitureItem = {
          ...base,
          x: source.x + dx * ring * DUPLICATE_STEP_MM,
          y: source.y + dy * ring * DUPLICATE_STEP_MM,
        };
        if (checkCollisionWithOthers(candidate, furniture, new Set())) continue;
        if (placementError(candidate, structure)) continue;
        const { past, future } = pushSnapshotFromState(get);
        set({
          furniture: [...furniture, candidate],
          selectedEntity: { kind: "furniture", id: candidate.id },
          historyPast: past,
          historyFuture: future,
          validationErrors: [],
        });
        return candidate.id;
      }
    }
    set({ validationErrors: [FURNITURE_DUPLICATE_NO_SPACE_ERROR] });
    return null;
  },

  setFurnitureLocked: (id, locked) =>
    set((state) => ({
      furniture: state.furniture.map((item) => (item.id === id ? { ...item, locked } : item)),
      // 옮기던 가구를 잠그면 배치 모드를 끝낸다.
      placingFurnitureId: locked && state.placingFurnitureId === id ? null : state.placingFurnitureId,
      placingFurniture: locked && state.placingFurnitureId === id ? null : state.placingFurniture,
      validationErrors: [],
    })),

  attachToParent: (childId, parentId) => {
    const { furniture } = get();
    const child = furniture.find((f) => f.id === childId);
    const parent = furniture.find((f) => f.id === parentId);
    if (!child || !parent) return;
    if (parent.parentId) return;
    if (child.parentId) return;

    const offset = computeAttachOffset(child, parent);
    const { past, future } = pushSnapshotFromState(get);

    set({
      furniture: furniture.map((f) =>
        f.id === childId
          ? { ...f, parentId, attachOffsetX: offset.attachOffsetX, attachOffsetY: offset.attachOffsetY }
          : f
      ),
      historyPast: past,
      historyFuture: future,
    });
  },

  detachFromParent: (childId) => {
    const { furniture } = get();
    const child = furniture.find((f) => f.id === childId);
    if (!child || !child.parentId) return;

    const { past, future } = pushSnapshotFromState(get);

    set({
      furniture: furniture.map((f) =>
        f.id === childId
          ? { ...f, parentId: undefined, attachOffsetX: undefined, attachOffsetY: undefined }
          : f
      ),
      historyPast: past,
      historyFuture: future,
    });
  },
});
