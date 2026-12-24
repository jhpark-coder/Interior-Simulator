import type { MaterialAssignment } from "./types";

export type InteriorMoodPreset = {
  id: string;
  name: string;
  description: string;
  colors: {
    wall: string;
    floor: string;
    door: string;
    window: string;
  };
};

export const INTERIOR_MOOD_PRESETS: InteriorMoodPreset[] = [
  {
    id: "white-wood",
    name: "화이트 우드",
    description: "아이보리 벽 · 내추럴 오크 마루",
    colors: {
      wall: "#f7f4ef",
      floor: "#d3b38c",
      door: "#b8895c",
      window: "#f1eee9",
    },
  },
  {
    id: "modern-gray",
    name: "모던 그레이",
    description: "오프화이트 벽 · 스톤 그레이 바닥",
    colors: {
      wall: "#eef0f2",
      floor: "#b8bec4",
      door: "#434a52",
      window: "#363c42",
    },
  },
  {
    id: "warm-beige",
    name: "웜 베이지",
    description: "크림 베이지 벽 · 샌드 우드 바닥",
    colors: {
      wall: "#efe7db",
      floor: "#cfb697",
      door: "#a98d73",
      window: "#dcd2c4",
    },
  },
  {
    id: "deep-walnut",
    name: "딥 월넛",
    description: "웜화이트 벽 · 다크 월넛 마루",
    colors: {
      wall: "#f2ede6",
      floor: "#7c5a41",
      door: "#593e2b",
      window: "#4d3b2e",
    },
  },
];

function findSurfaceColor(
  materials: MaterialAssignment[],
  targetId: string,
  surface: MaterialAssignment["surface"]
): string | null {
  return (
    materials.find(
      (item) => item.targetId === targetId && item.surface === surface
    )?.color?.toLowerCase() ?? null
  );
}

/** 현재 배치안의 벽·바닥 색상이 일치하는 무드 프리셋 ID를 찾는다. */
export function detectActiveMoodPresetId(
  materials: MaterialAssignment[]
): string | null {
  const wall = findSurfaceColor(materials, "all-walls", "wall");
  const floor = findSurfaceColor(materials, "all-floors", "floor");
  if (!wall || !floor) return null;
  const matched = INTERIOR_MOOD_PRESETS.find(
    (preset) =>
      preset.colors.wall.toLowerCase() === wall &&
      preset.colors.floor.toLowerCase() === floor
  );
  return matched?.id ?? null;
}
