import type { FloorStructure, Vec2, Wall } from "../domain/structure";
import { projectPointToWall, wallLength } from "../domain/structure";
import type { FurnitureItem } from "../types";
import { getRotatedCorners } from "./geometry2d";

export type WallSnapResult = {
  x: number;
  y: number;
  rotation: number;
  snappedWallId: string | null;
};

export type DistanceGuideDirection = "left" | "right" | "up" | "down";

export type DistanceGuide = {
  direction: DistanceGuideDirection;
  start: Vec2;
  end: Vec2;
  distanceMm: number;
  targetKind: "wall" | "furniture";
};

type Aabb = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

function getAabb(item: Pick<FurnitureItem, "x" | "y" | "width" | "depth" | "rotation">): Aabb {
  const corners = getRotatedCorners(item as FurnitureItem);
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function wallAngleDeg(wall: Wall): number {
  const rad = Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x);
  return normalizeAngle((rad * 180) / Math.PI);
}

/**
 * 가구가 벽 가까이(기본 240mm 이내)에 있으면 가장 가까운 벽면 안쪽으로 자동 밀착하고
 * 벽 방향에 맞춰 회전각을 정렬한다.
 */
export function snapFurnitureToNearestWall(
  item: Pick<FurnitureItem, "x" | "y" | "width" | "depth" | "rotation">,
  structure: FloorStructure,
  thresholdMm = 240,
  autoRotate = true
): WallSnapResult {
  if (structure.walls.length === 0) {
    return { x: item.x, y: item.y, rotation: item.rotation, snappedWallId: null };
  }

  const center: Vec2 = {
    x: item.x + item.width / 2,
    y: item.y + item.depth / 2,
  };

  let bestWall: Wall | null = null;
  let bestGap = Infinity;
  let bestProjection: { point: Vec2; distance: number } | null = null;
  let bestNormal: Vec2 = { x: 0, y: 0 };
  let bestRotation = item.rotation;

  for (const wall of structure.walls) {
    const len = wallLength(wall);
    if (len < 100) continue;
    const proj = projectPointToWall(center, wall);
    // Only snap when projection lies along the wall span (not far past its endpoints)
    if (proj.t < -0.05 || proj.t > 1.05) continue;

    const dx = center.x - proj.point.x;
    const dy = center.y - proj.point.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-3) continue;

    const nx = dx / dist;
    const ny = dy / dist;

    // Align furniture back (depth/2 along normal) with the wall
    const wAngle = wallAngleDeg(wall);
    // Choose orientation so furniture front faces away from wall (normal direction)
    const candidateRot = autoRotate
      ? normalizeAngle(Math.round((Math.atan2(ny, nx) * 180) / Math.PI - 90))
      : item.rotation;

    // Effective half-extent along wall normal
    const effHalf = autoRotate
      ? item.depth / 2
      : Math.abs(Math.cos(((item.rotation - wAngle) * Math.PI) / 180)) * (item.depth / 2) +
        Math.abs(Math.sin(((item.rotation - wAngle) * Math.PI) / 180)) * (item.width / 2);

    const wallClearance = wall.thickness / 2;
    const gap = dist - wallClearance - effHalf;

    if (gap >= -effHalf && gap <= thresholdMm && Math.abs(gap) < Math.abs(bestGap)) {
      bestWall = wall;
      bestGap = gap;
      bestProjection = { point: proj.point, distance: dist };
      bestNormal = { x: nx, y: ny };
      bestRotation = candidateRot;
    }
  }

  if (!bestWall || !bestProjection) {
    return { x: item.x, y: item.y, rotation: item.rotation, snappedWallId: null };
  }

  const effHalf = autoRotate
    ? item.depth / 2
    : Math.abs(Math.cos(((item.rotation - wallAngleDeg(bestWall)) * Math.PI) / 180)) *
        (item.depth / 2) +
      Math.abs(Math.sin(((item.rotation - wallAngleDeg(bestWall)) * Math.PI) / 180)) *
        (item.width / 2);

  // Place flush against wall inner face with 10mm clean margin
  const targetDist = bestWall.thickness / 2 + effHalf + 10;
  const snappedCenterX = bestProjection.point.x + bestNormal.x * targetDist;
  const snappedCenterY = bestProjection.point.y + bestNormal.y * targetDist;

  return {
    x: Math.round(snappedCenterX - item.width / 2),
    y: Math.round(snappedCenterY - item.depth / 2),
    rotation: bestRotation,
    snappedWallId: bestWall.id,
  };
}

function raySegmentIntersectX(
  y: number,
  x0: number,
  dir: 1 | -1,
  wall: Wall
): number | null {
  const minY = Math.min(wall.start.y, wall.end.y);
  const maxY = Math.max(wall.start.y, wall.end.y);
  if (y < minY - 1 || y > maxY + 1) return null;
  const dy = wall.end.y - wall.start.y;
  if (Math.abs(dy) < 1e-3) return null;
  const t = (y - wall.start.y) / dy;
  if (t < 0 || t > 1) return null;
  const hitX = wall.start.x + t * (wall.end.x - wall.start.x);
  const offset = dir === 1 ? hitX - wall.thickness / 2 - x0 : x0 - (hitX + wall.thickness / 2);
  return offset >= 0 ? offset : null;
}

function raySegmentIntersectY(
  x: number,
  y0: number,
  dir: 1 | -1,
  wall: Wall
): number | null {
  const minX = Math.min(wall.start.x, wall.end.x);
  const maxX = Math.max(wall.start.x, wall.end.x);
  if (x < minX - 1 || x > maxX + 1) return null;
  const dx = wall.end.x - wall.start.x;
  if (Math.abs(dx) < 1e-3) return null;
  const t = (x - wall.start.x) / dx;
  if (t < 0 || t > 1) return null;
  const hitY = wall.start.y + t * (wall.end.y - wall.start.y);
  const offset = dir === 1 ? hitY - wall.thickness / 2 - y0 : y0 - (hitY + wall.thickness / 2);
  return offset >= 0 ? offset : null;
}

/**
 * 선택·드래그 중인 가구의 상하좌우 4방향에서 가장 가까운 벽 또는 이웃 가구까지의 거리(mm) 가이드선을 계산한다.
 */
export function computeDistanceGuides(
  active: Pick<FurnitureItem, "x" | "y" | "width" | "depth" | "rotation"> & { id?: string },
  structure: FloorStructure,
  allFurniture: FurnitureItem[]
): DistanceGuide[] {
  const box = getAabb(active);
  const midX = (box.minX + box.maxX) / 2;
  const midY = (box.minY + box.maxY) / 2;
  const others = allFurniture.filter((f) => f.id !== active.id).map((f) => getAabb(f));

  const guides: DistanceGuide[] = [];

  const checkDir = (
    direction: DistanceGuideDirection,
    start: Vec2,
    computeWallDist: (wall: Wall) => number | null,
    computeBoxDist: (other: Aabb) => number | null,
    makeEnd: (dist: number) => Vec2
  ) => {
    let bestDist = Infinity;
    let bestKind: "wall" | "furniture" = "wall";

    for (const wall of structure.walls) {
      const d = computeWallDist(wall);
      if (d !== null && d < bestDist) {
        bestDist = d;
        bestKind = "wall";
      }
    }
    for (const other of others) {
      const d = computeBoxDist(other);
      if (d !== null && d < bestDist) {
        bestDist = d;
        bestKind = "furniture";
      }
    }

    if (Number.isFinite(bestDist) && bestDist >= 1 && bestDist <= 8000) {
      guides.push({
        direction,
        start,
        end: makeEnd(bestDist),
        distanceMm: Math.round(bestDist),
        targetKind: bestKind,
      });
    }
  };

  checkDir(
    "left",
    { x: box.minX, y: midY },
    (w) => raySegmentIntersectX(midY, box.minX, -1, w),
    (o) => (o.minY <= box.maxY && o.maxY >= box.minY && o.maxX <= box.minX ? box.minX - o.maxX : null),
    (d) => ({ x: box.minX - d, y: midY })
  );

  checkDir(
    "right",
    { x: box.maxX, y: midY },
    (w) => raySegmentIntersectX(midY, box.maxX, 1, w),
    (o) => (o.minY <= box.maxY && o.maxY >= box.minY && o.minX >= box.maxX ? o.minX - box.maxX : null),
    (d) => ({ x: box.maxX + d, y: midY })
  );

  checkDir(
    "up",
    { x: midX, y: box.minY },
    (w) => raySegmentIntersectY(midX, box.minY, -1, w),
    (o) => (o.minX <= box.maxX && o.maxX >= box.minX && o.maxY <= box.minY ? box.minY - o.maxY : null),
    (d) => ({ x: midX, y: box.minY - d })
  );

  checkDir(
    "down",
    { x: midX, y: box.maxY },
    (w) => raySegmentIntersectY(midX, box.maxY, 1, w),
    (o) => (o.minX <= box.maxX && o.maxX >= box.minX && o.minY >= box.maxY ? o.minY - box.maxY : null),
    (d) => ({ x: midX, y: box.maxY + d })
  );

  return guides;
}
