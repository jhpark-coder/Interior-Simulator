import type { StructureBounds } from "./structure3dMath";

export type CompassFacing = "south" | "east" | "west" | "north";

export const COMPASS_LABELS: Record<CompassFacing, string> = {
  south: "남향",
  east: "동향",
  west: "서향",
  north: "북향",
};

/**
 * 평면도 아래쪽(+Z)이 바라보는 방위(facing)에 따라 태양 방위각을 회전한다.
 * - south: +Z가 남쪽 (정오 태양이 +Z 쪽에서 비춤)
 * - east:  +Z가 동쪽 (오전 태양이 +Z 쪽에서 비춤)
 * - west:  +Z가 서쪽 (오후 태양이 +Z 쪽에서 비춤)
 * - north: +Z가 북쪽 (정오 태양이 -Z 쪽에서 비춤)
 */
const FACING_ROTATION_RAD: Record<CompassFacing, number> = {
  south: 0,
  east: -Math.PI / 2,
  west: Math.PI / 2,
  north: Math.PI,
};

export type SunLightState = {
  position: [number, number, number];
  intensity: number;
  color: string;
  ambientIntensity: number;
  skyColor: string;
  elevationDeg: number;
};

export function formatSolarHour(hour: number): string {
  const clamped = Math.max(6, Math.min(20, hour));
  const whole = Math.floor(clamped);
  const mins = Math.round((clamped - whole) * 60);
  const period = whole < 12 ? "오전" : "오후";
  const displayHour = whole === 12 ? 12 : whole % 12;
  return mins > 0 ? `${period} ${displayHour}시 ${mins}분` : `${period} ${displayHour}시`;
}

export function computeSunState(
  facing: CompassFacing,
  hour: number,
  bounds: Pick<StructureBounds, "centerX" | "centerY">,
  maxDimension: number
): SunLightState {
  const clampedHour = Math.max(6, Math.min(20, hour));
  // 6시(일출, -1) ~ 13시(남중, 0) ~ 20시(일몰, +1)
  const normalized = (clampedHour - 13) / 7;
  // 태양 고도: 정오 근처 최대 약 62°, 아침/저녁 최소 약 14°
  const elevationRad = ((14 + 48 * Math.cos((normalized * Math.PI) / 2)) * Math.PI) / 180;
  // 기준 방위각(남향 기준): 오전(-X 동쪽) → 정오(+Z 남쪽) → 오후(+X 서쪽)
  const baseAzimuthRad = normalized * (Math.PI * 0.48);
  const azimuthRad = baseAzimuthRad + FACING_ROTATION_RAD[facing];

  const radius = Math.max(maxDimension * 1.9, 6000);
  const horiz = radius * Math.cos(elevationRad);
  const x = bounds.centerX - Math.sin(azimuthRad) * horiz;
  const y = radius * Math.sin(elevationRad);
  const z = bounds.centerY + Math.cos(azimuthRad) * horiz;

  const daylight = Math.max(0, Math.cos((normalized * Math.PI) / 2));
  const intensity = Number((0.45 + daylight * 1.05).toFixed(2));
  const ambientIntensity = Number((0.28 + daylight * 0.22).toFixed(2));

  let color = "#fff9f0";
  let skyColor = "#f6f3ee";
  if (clampedHour <= 8.5) {
    color = "#ffd9b3";
    skyColor = "#f5efe9";
  } else if (clampedHour >= 17) {
    color = "#ffcaa0";
    skyColor = "#f2eae3";
  } else if (clampedHour >= 11 && clampedHour <= 14.5) {
    color = "#fffdf8";
    skyColor = "#f7f5f0";
  }

  return {
    position: [x, y, z],
    intensity,
    color,
    ambientIntensity,
    skyColor,
    elevationDeg: Math.round((elevationRad * 180) / Math.PI),
  };
}
