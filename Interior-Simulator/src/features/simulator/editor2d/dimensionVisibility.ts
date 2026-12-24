import type { WallKind } from "../domain/structure";

const EXTERIOR_MIN_SCREEN_PX = 96;
const INTERIOR_MIN_SCREEN_PX = 152;

/**
 * 2D 도면에서 벽 치수 배지를 표시할지 결정한다.
 * - 선택한 벽은 줌 배율과 무관하게 항상 표시한다.
 * - 외벽은 화면상 96px 이상일 때 표시해 전체 윤곽 치수를 유지한다.
 * - 내벽·가벽은 충분히 확대(152px 이상)했을 때만 표시해 Split 축소 화면에서
 *   방 이름·면적 라벨과 겹치는 것을 막는다.
 */
export function shouldShowWallDimension(params: {
  lengthMm: number;
  scale: number;
  kind: WallKind;
  selected: boolean;
}): boolean {
  if (params.selected) return true;
  const screenLength = params.lengthMm * params.scale;
  const threshold =
    params.kind === "exterior" ? EXTERIOR_MIN_SCREEN_PX : INTERIOR_MIN_SCREEN_PX;
  return screenLength >= threshold;
}
