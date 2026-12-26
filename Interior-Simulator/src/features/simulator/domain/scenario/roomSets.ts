import { DEFAULT_FURNITURE_COLOR, ITEM_CATALOG } from "../../constants";
import type { FurnitureItem, ItemDefinition } from "../../types";
import {
  checkCollisionWithOthers,
  validateFurnitureInStructure,
} from "../../utils";
import {
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  type FloorStructure,
  type Vec2,
} from "../structure";

type StructureRoom = FloorStructure["rooms"][number];

export type RoomFurnitureSetId = "living-set" | "bedroom-set" | "study-set";

export type RoomSetItemSpec = {
  catalogId: string;
  offsetX: number;
  offsetY: number;
  rotation?: number;
};

export type RoomFurnitureSet = {
  id: RoomFurnitureSetId;
  name: string;
  description: string;
  roomNameKeywords: string[];
  items: RoomSetItemSpec[];
};

export const ROOM_FURNITURE_SETS: RoomFurnitureSet[] = [
  {
    id: "living-set",
    name: "거실 세트",
    description: "3인 소파 · 커피테이블 · TV장 · 화분",
    roomNameKeywords: ["거실"],
    items: [
      { catalogId: "tv-stand-1800", offsetX: 0, offsetY: -860, rotation: 0 },
      { catalogId: "coffee-table", offsetX: 0, offsetY: -60, rotation: 0 },
      { catalogId: "sofa-3", offsetX: 0, offsetY: 860, rotation: 0 },
      { catalogId: "indoor-plant", offsetX: 1180, offsetY: -820, rotation: 0 },
    ],
  },
  {
    id: "bedroom-set",
    name: "침실 세트",
    description: "퀸 침대 · 협탁 · 화장대",
    roomNameKeywords: ["안방", "침실", "방 1"],
    items: [
      { catalogId: "bed-queen", offsetX: 0, offsetY: 0, rotation: 0 },
      { catalogId: "nightstand", offsetX: 1080, offsetY: -620, rotation: 0 },
      { catalogId: "vanity-mirror", offsetX: -1280, offsetY: -420, rotation: 0 },
    ],
  },
  {
    id: "study-set",
    name: "서재 세트",
    description: "책상 · 사무 의자 · 4단 책장 · 스탠드 조명",
    roomNameKeywords: ["서재", "방 2", "방 3"],
    items: [
      { catalogId: "desk-standard", offsetX: 0, offsetY: -220, rotation: 0 },
      { catalogId: "chair-office", offsetX: 0, offsetY: 460, rotation: 0 },
      { catalogId: "bookshelf-4tier-80", offsetX: -1160, offsetY: -260, rotation: 0 },
      { catalogId: "floor-lamp", offsetX: 980, offsetY: -260, rotation: 0 },
    ],
  },
];

const CATALOG_BY_ID = new Map<string, ItemDefinition>(
  ITEM_CATALOG.map((item) => [item.id, item])
);

const GRID_STEP_MM = 200;

function roomInteriorAnchor(room: StructureRoom): Vec2 {
  const centroid = polygonCentroid(room.polygon);
  if (pointInPolygon(centroid, room.polygon)) return centroid;
  const xs = room.polygon.map((p) => p.x);
  const ys = room.polygon.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  for (let y = minY + GRID_STEP_MM; y < maxY; y += GRID_STEP_MM) {
    for (let x = minX + GRID_STEP_MM; x < maxX; x += GRID_STEP_MM) {
      if (pointInPolygon({ x, y }, room.polygon)) return { x, y };
    }
  }
  return centroid;
}

function rankCandidateRooms(
  structure: FloorStructure,
  keywords: string[]
): StructureRoom[] {
  const rooms = [...structure.rooms];
  const matches = (room: StructureRoom) =>
    keywords.some((kw) => room.name.includes(kw));

  return rooms.sort((a, b) => {
    const am = matches(a) ? 1 : 0;
    const bm = matches(b) ? 1 : 0;
    if (am !== bm) return bm - am;
    return polygonArea(b.polygon) - polygonArea(a.polygon);
  });
}

function makeDraft(
  def: ItemDefinition,
  centerX: number,
  centerY: number,
  rotation: number,
  tempId: string
): FurnitureItem {
  return {
    id: tempId,
    type: def.type,
    category: def.category,
    name: def.name,
    x: Math.round(centerX - def.width / 2),
    y: Math.round(centerY - def.depth / 2),
    width: def.width,
    depth: def.depth,
    height: def.height,
    rotation,
    color: DEFAULT_FURNITURE_COLOR,
    zIndex: 0,
    locked: false,
  };
}

function canPlace(
  candidate: FurnitureItem,
  structure: FloorStructure,
  occupied: FurnitureItem[]
): boolean {
  if (!validateFurnitureInStructure(candidate, structure).valid) return false;
  if (checkCollisionWithOthers(candidate, occupied, new Set())) return false;
  return true;
}

function findValidPlacementInRoom(
  def: ItemDefinition,
  room: StructureRoom,
  preferredCenter: Vec2,
  rotation: number,
  structure: FloorStructure,
  occupied: FurnitureItem[],
  tempId: string
): FurnitureItem | null {
  const direct = makeDraft(def, preferredCenter.x, preferredCenter.y, rotation, tempId);
  if (canPlace(direct, structure, occupied)) return direct;

  const xs = room.polygon.map((p) => p.x);
  const ys = room.polygon.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const candidates: Array<{ x: number; y: number; dist: number }> = [];
  for (let y = minY + GRID_STEP_MM; y < maxY; y += GRID_STEP_MM) {
    for (let x = minX + GRID_STEP_MM; x < maxX; x += GRID_STEP_MM) {
      if (!pointInPolygon({ x, y }, room.polygon)) continue;
      candidates.push({
        x,
        y,
        dist: Math.hypot(x - preferredCenter.x, y - preferredCenter.y),
      });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);

  for (const pt of candidates) {
    const attempt = makeDraft(def, pt.x, pt.y, rotation, tempId);
    if (canPlace(attempt, structure, occupied)) return attempt;
  }
  return null;
}

export type RoomSetPlacementPlan = {
  set: RoomFurnitureSet;
  placed: Array<Omit<FurnitureItem, "id">>;
  skippedCount: number;
  roomName: string | null;
};

/**
 * 방별 추천 가구 세트를 현재 구조에서 벽·기존 가구와 겹치지 않는 위치로 배치 계획을 계산한다.
 */
export function planRoomSetPlacement(
  setId: RoomFurnitureSetId,
  structure: FloorStructure,
  existingFurniture: FurnitureItem[]
): RoomSetPlacementPlan {
  const set = ROOM_FURNITURE_SETS.find((item) => item.id === setId) ?? ROOM_FURNITURE_SETS[0];
  const candidateRooms = rankCandidateRooms(structure, set.roomNameKeywords);
  if (candidateRooms.length === 0) {
    return { set, placed: [], skippedCount: set.items.length, roomName: null };
  }

  const primaryRoom = candidateRooms[0];
  const primaryAnchor = roomInteriorAnchor(primaryRoom);
  const occupied: FurnitureItem[] = [...existingFurniture];
  const placed: Array<Omit<FurnitureItem, "id">> = [];
  let skippedCount = 0;

  set.items.forEach((spec, idx) => {
    const def = CATALOG_BY_ID.get(spec.catalogId);
    if (!def) {
      skippedCount += 1;
      return;
    }

    const tempId = `__room_set_tmp_${idx}`;
    const rotation = spec.rotation ?? 0;
    const preferred = {
      x: primaryAnchor.x + spec.offsetX,
      y: primaryAnchor.y + spec.offsetY,
    };

    let matched = findValidPlacementInRoom(
      def,
      primaryRoom,
      preferred,
      rotation,
      structure,
      occupied,
      tempId
    );

    if (!matched) {
      for (const fallbackRoom of candidateRooms.slice(1)) {
        const anchor = roomInteriorAnchor(fallbackRoom);
        matched = findValidPlacementInRoom(
          def,
          fallbackRoom,
          anchor,
          rotation,
          structure,
          occupied,
          tempId
        );
        if (matched) break;
      }
    }

    if (matched) {
      occupied.push(matched);
      const { id: _ignored, ...withoutId } = matched;
      void _ignored;
      placed.push(withoutId);
    } else {
      skippedCount += 1;
    }
  });

  return {
    set,
    placed,
    skippedCount,
    roomName: primaryRoom.name,
  };
}
