import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export type FloorPatternId = "wood-plank" | "herringbone" | "porcelain-tile" | "solid";

export type FloorPatternOption = {
  id: FloorPatternId;
  label: string;
  roughness: number;
};

export const FLOOR_PATTERN_OPTIONS: FloorPatternOption[] = [
  { id: "wood-plank", label: "원목 마루", roughness: 0.74 },
  { id: "herringbone", label: "헤링본", roughness: 0.72 },
  { id: "porcelain-tile", label: "포세린 타일", roughness: 0.42 },
  { id: "solid", label: "단색", roughness: 0.8 },
];

export function getFloorPatternOption(pattern: FloorPatternId): FloorPatternOption {
  return (
    FLOOR_PATTERN_OPTIONS.find((opt) => opt.id === pattern) ?? FLOOR_PATTERN_OPTIONS[0]
  );
}

const textureCache = new Map<FloorPatternId, CanvasTexture>();

/**
 * 3D 바닥용 프로시저럴 텍스처(그레이스케일 패턴)를 생성한다.
 * material.color와 곱해져 어떤 바닥 색상에도 자연스럽게 어울린다.
 */
export function getFloorPatternTexture(pattern: FloorPatternId): CanvasTexture | null {
  if (pattern === "solid" || typeof document === "undefined") return null;
  const cached = textureCache.get(pattern);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#f4f4f4";
  ctx.fillRect(0, 0, size, size);

  if (pattern === "wood-plank") {
    const planks = 4;
    const plankH = size / planks;
    for (let i = 0; i < planks; i += 1) {
      const shade = 236 + ((i * 11) % 16);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.fillRect(0, i * plankH, size, plankH - 2);
      // subtle wood grain lines
      ctx.strokeStyle = "rgba(120, 100, 80, 0.08)";
      ctx.lineWidth = 1;
      for (let g = 6; g < plankH - 4; g += 9) {
        ctx.beginPath();
        ctx.moveTo(0, i * plankH + g);
        ctx.lineTo(size, i * plankH + g + ((i % 2 === 0 ? 1 : -1) * 2));
        ctx.stroke();
      }
      // plank seam
      ctx.fillStyle = "rgba(85, 70, 55, 0.24)";
      ctx.fillRect(0, (i + 1) * plankH - 2, size, 2);
      const jointX = ((i * 97 + 40) % (size - 40)) + 20;
      ctx.fillRect(jointX, i * plankH, 2, plankH);
    }
  } else if (pattern === "herringbone") {
    const step = 32;
    ctx.strokeStyle = "rgba(85, 70, 55, 0.22)";
    ctx.lineWidth = 2;
    for (let y = -size; y < size * 2; y += step) {
      for (let x = -size; x < size * 2; x += step * 2) {
        ctx.fillStyle = (Math.floor((x + y) / step) % 2 === 0) ? "#efefef" : "#e3e3e3";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + step, y + step);
        ctx.lineTo(x + step * 2, y);
        ctx.lineTo(x + step, y - step);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (pattern === "porcelain-tile") {
    const tiles = 2;
    const tile = size / tiles;
    for (let r = 0; r < tiles; r += 1) {
      for (let c = 0; c < tiles; c += 1) {
        const shade = (r + c) % 2 === 0 ? 248 : 241;
        ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
        ctx.fillRect(c * tile + 2, r * tile + 2, tile - 4, tile - 4);
      }
    }
    ctx.strokeStyle = "rgba(110, 106, 100, 0.28)";
    ctx.lineWidth = 3;
    for (let i = 0; i <= tiles; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * tile, 0);
      ctx.lineTo(i * tile, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * tile);
      ctx.lineTo(size, i * tile);
      ctx.stroke();
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  // ShapeGeometry UVs are in mm coordinates -> repeat every ~900mm
  texture.repeat.set(0.0011, 0.0011);
  texture.needsUpdate = true;
  textureCache.set(pattern, texture);
  return texture;
}
