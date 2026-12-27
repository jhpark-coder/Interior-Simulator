import { polygonArea, type FloorStructure } from "../domain/structure";
import type { FurnitureItem } from "../types";

export type RoomAreaSummary = {
  name: string;
  areaSqm: number;
};

export type FurnitureGroupSummary = {
  name: string;
  count: number;
  width: number;
  depth: number;
  height: number;
};

export type ShareReportSummary = {
  projectName: string;
  scenarioName: string;
  totalAreaSqm: number;
  totalPyeong: number;
  wallCount: number;
  roomCount: number;
  furnitureCount: number;
  rooms: RoomAreaSummary[];
  furnitureGroups: FurnitureGroupSummary[];
};

const SQM_PER_PYEONG = 3.305785;

/**
 * 현재 집 구조와 배치된 가구 목록으로 공유 카드에 표시할 면적·가구 요약을 계산한다.
 */
export function computeReportSummary(
  projectName: string,
  scenarioName: string,
  structure: FloorStructure,
  furniture: FurnitureItem[]
): ShareReportSummary {
  const rooms: RoomAreaSummary[] = structure.rooms
    .map((room) => ({
      name: room.name || "방",
      areaSqm: Math.round((polygonArea(room.polygon) / 1_000_000) * 10) / 10,
    }))
    .sort((a, b) => b.areaSqm - a.areaSqm);

  const totalAreaSqm =
    Math.round(rooms.reduce((sum, r) => sum + r.areaSqm, 0) * 10) / 10;
  const totalPyeong = Math.round((totalAreaSqm / SQM_PER_PYEONG) * 10) / 10;

  const groupMap = new Map<string, FurnitureGroupSummary>();
  for (const item of furniture) {
    const key = `${item.name}|${item.width}x${item.depth}x${item.height}`;
    const existing = groupMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      groupMap.set(key, {
        name: item.name,
        count: 1,
        width: Math.round(item.width),
        depth: Math.round(item.depth),
        height: Math.round(item.height),
      });
    }
  }

  const furnitureGroups = [...groupMap.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko")
  );

  return {
    projectName: projectName.trim() || "나의 집",
    scenarioName: scenarioName.trim() || "기본 배치",
    totalAreaSqm,
    totalPyeong,
    wallCount: structure.walls.length,
    roomCount: structure.rooms.length,
    furnitureCount: furniture.length,
    rooms,
    furnitureGroups,
  };
}

export function buildReportFileName(projectName: string, scenarioName: string): string {
  const safe = `${projectName || "interior"}-${scenarioName || "layout"}`
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 60);
  return `${safe || "interior-report"}-공유카드.png`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** 2D 캔버스가 숨겨져 있거나 캡처가 비어 있을 때 사용하는 깔끔한 벡터 평면도 렌더러 */
function drawVectorFloorplan(
  ctx: CanvasRenderingContext2D,
  structure: FloorStructure,
  furniture: FurnitureItem[],
  box: { x: number; y: number; w: number; h: number }
) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const w of structure.walls) {
    xs.push(w.start.x, w.end.x);
    ys.push(w.start.y, w.end.y);
  }
  if (xs.length === 0) return;

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const pad = 28;
  const scale = Math.min((box.w - pad * 2) / spanX, (box.h - pad * 2) / spanY);
  const offsetX = box.x + (box.w - spanX * scale) / 2 - minX * scale;
  const offsetY = box.y + (box.h - spanY * scale) / 2 - minY * scale;

  ctx.save();
  // Rooms
  for (const room of structure.rooms) {
    if (room.polygon.length < 3) continue;
    ctx.beginPath();
    room.polygon.forEach((pt, idx) => {
      const px = offsetX + pt.x * scale;
      const py = offsetY + pt.y * scale;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = "#f2ebe0";
    ctx.fill();
  }

  // Furniture
  for (const item of furniture) {
    const cx = offsetX + (item.x + item.width / 2) * scale;
    const cy = offsetY + (item.y + item.depth / 2) * scale;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.fillStyle = item.color || "#c28b62";
    ctx.strokeStyle = "#4d3e32";
    ctx.lineWidth = 1.2;
    ctx.fillRect((-item.width * scale) / 2, (-item.depth * scale) / 2, item.width * scale, item.depth * scale);
    ctx.strokeRect((-item.width * scale) / 2, (-item.depth * scale) / 2, item.width * scale, item.depth * scale);
    ctx.restore();
  }

  // Walls
  ctx.strokeStyle = "#2b2622";
  ctx.lineCap = "round";
  for (const w of structure.walls) {
    ctx.lineWidth = Math.max(2, w.thickness * scale);
    ctx.beginPath();
    ctx.moveTo(offsetX + w.start.x * scale, offsetY + w.start.y * scale);
    ctx.lineTo(offsetX + w.end.x * scale, offsetY + w.end.y * scale);
    ctx.stroke();
  }
  ctx.restore();
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  box: { x: number; y: number; w: number; h: number }
) {
  if (source.width === 0 || source.height === 0) return;
  const ratio = Math.min(box.w / source.width, box.h / source.height);
  const drawW = source.width * ratio;
  const drawH = source.height * ratio;
  const dx = box.x + (box.w - drawW) / 2;
  const dy = box.y + (box.h - drawH) / 2;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

function captureKonvaComposite(): HTMLCanvasElement | null {
  const canvases = Array.from(
    document.querySelectorAll<HTMLCanvasElement>(".structure-canvas canvas")
  ).filter((c) => c.width > 0 && c.height > 0);
  if (canvases.length === 0) return null;

  const base = canvases[0];
  const merged = document.createElement("canvas");
  merged.width = base.width;
  merged.height = base.height;
  const ctx = merged.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#faf7f2";
  ctx.fillRect(0, 0, merged.width, merged.height);
  for (const layer of canvases) {
    try {
      ctx.drawImage(layer, 0, 0, merged.width, merged.height);
    } catch {
      // ignore tainted layer
    }
  }
  return merged;
}

function captureScene3DCanvas(): HTMLCanvasElement | null {
  const canvas = document.querySelector<HTMLCanvasElement>(
    ".scene3d-shell canvas, .structure-scene-3d canvas, canvas[data-engine]"
  );
  if (!canvas || canvas.width === 0 || canvas.height === 0) return null;
  return canvas;
}

/**
 * 현재 2D·3D 화면과 공간·가구 요약을 합쳐 1600×1000 고화질 PNG 공유 카드를 생성한다.
 */
export function renderShareCardDataUrl(
  projectName: string,
  scenarioName: string,
  structure: FloorStructure,
  furniture: FurnitureItem[]
): { dataUrl: string; fileName: string; summary: ShareReportSummary } {
  const summary = computeReportSummary(projectName, scenarioName, structure, furniture);
  const fileName = buildReportFileName(summary.projectName, summary.scenarioName);

  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl: "", fileName, summary };
  }

  // Warm studio background
  ctx.fillStyle = "#f7f3ec";
  ctx.fillRect(0, 0, 1600, 1000);

  // Header bar
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, 40, 32, 1520, 106, 18);
  ctx.fill();
  ctx.strokeStyle = "#e6dfd4";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Studio badge
  ctx.fillStyle = "#c2592c";
  drawRoundedRect(ctx, 68, 56, 174, 30, 999);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 13px sans-serif";
  ctx.fillText("INTERIOR STUDIO", 94, 76);

  // Title & subtitle
  ctx.fillStyle = "#231f1c";
  ctx.font = "700 28px sans-serif";
  ctx.fillText(`${summary.projectName} · ${summary.scenarioName}`, 262, 82);

  ctx.fillStyle = "#706860";
  ctx.font = "500 15px sans-serif";
  const dateText = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  ctx.fillText(
    `총 면적 ${summary.totalAreaSqm}㎡ (약 ${summary.totalPyeong}평) · 방 ${summary.roomCount}개 · 배치 가구 ${summary.furnitureCount}개 · ${dateText}`,
    262,
    114
  );

  // Left preview card (2D Floorplan)
  const leftCard = { x: 40, y: 162, w: 745, h: 560 };
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, leftCard.x, leftCard.y, leftCard.w, leftCard.h, 18);
  ctx.fill();
  ctx.strokeStyle = "#e6dfd4";
  ctx.stroke();

  ctx.fillStyle = "#6e655c";
  ctx.font = "700 14px sans-serif";
  ctx.fillText("2D 평면 배치도", leftCard.x + 24, leftCard.y + 34);

  const canvas2d = captureKonvaComposite();
  const leftInner = { x: leftCard.x + 20, y: leftCard.y + 50, w: leftCard.w - 40, h: leftCard.h - 70 };
  if (canvas2d) {
    drawImageContain(ctx, canvas2d, leftInner);
  } else {
    drawVectorFloorplan(ctx, structure, furniture, leftInner);
  }

  // Right preview card (3D View or vector highlight)
  const rightCard = { x: 815, y: 162, w: 745, h: 560 };
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, rightCard.x, rightCard.y, rightCard.w, rightCard.h, 18);
  ctx.fill();
  ctx.strokeStyle = "#e6dfd4";
  ctx.stroke();

  ctx.fillStyle = "#6e655c";
  ctx.font = "700 14px sans-serif";
  const canvas3d = captureScene3DCanvas();
  ctx.fillText(
    canvas3d ? "3D 공간 스냅샷" : "공간 구조 요약도 (Split/3D에서 3D 캡처 포함)",
    rightCard.x + 24,
    rightCard.y + 34
  );

  const rightInner = { x: rightCard.x + 20, y: rightCard.y + 50, w: rightCard.w - 40, h: rightCard.h - 70 };
  if (canvas3d) {
    try {
      drawImageContain(ctx, canvas3d, rightInner);
    } catch {
      drawVectorFloorplan(ctx, structure, furniture, rightInner);
    }
  } else {
    drawVectorFloorplan(ctx, structure, furniture, rightInner);
  }

  // Bottom summary card
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, 40, 746, 1520, 220, 18);
  ctx.fill();
  ctx.strokeStyle = "#e6dfd4";
  ctx.stroke();

  // Rooms column
  ctx.fillStyle = "#c2592c";
  ctx.font = "700 14px sans-serif";
  ctx.fillText("방별 면적 요약", 68, 782);

  ctx.fillStyle = "#2b2622";
  ctx.font = "500 14px sans-serif";
  summary.rooms.slice(0, 8).forEach((room, idx) => {
    const col = Math.floor(idx / 4);
    const row = idx % 4;
    ctx.fillText(
      `• ${room.name} (${room.areaSqm}㎡)`,
      68 + col * 240,
      816 + row * 34
    );
  });

  // Divider
  ctx.strokeStyle = "#ece5da";
  ctx.beginPath();
  ctx.moveTo(570, 772);
  ctx.lineTo(570, 942);
  ctx.stroke();

  // Furniture column
  ctx.fillStyle = "#c2592c";
  ctx.font = "700 14px sans-serif";
  ctx.fillText(`배치 가구 목록 (${summary.furnitureCount}개)`, 600, 782);

  ctx.fillStyle = "#2b2622";
  ctx.font = "500 14px sans-serif";
  if (summary.furnitureGroups.length === 0) {
    ctx.fillStyle = "#8a8177";
    ctx.fillText("배치된 가구가 아직 없습니다.", 600, 816);
  } else {
    summary.furnitureGroups.slice(0, 12).forEach((group, idx) => {
      const col = Math.floor(idx / 4);
      const row = idx % 4;
      const qty = group.count > 1 ? ` ×${group.count}` : "";
      ctx.fillText(
        `• ${group.name}${qty} (${group.width}×${group.depth}mm)`,
        600 + col * 310,
        816 + row * 34
      );
    });
  }

  return {
    dataUrl: canvas.toDataURL("image/png"),
    fileName,
    summary,
  };
}

export function downloadShareCardPng(
  projectName: string,
  scenarioName: string,
  structure: FloorStructure,
  furniture: FurnitureItem[]
): { fileName: string; summary: ShareReportSummary } {
  const { dataUrl, fileName, summary } = renderShareCardDataUrl(
    projectName,
    scenarioName,
    structure,
    furniture
  );
  if (dataUrl) {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
  return { fileName, summary };
}
