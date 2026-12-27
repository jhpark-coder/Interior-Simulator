import { Group, Layer, Line, Rect, Text } from "react-konva";
import type { DistanceGuide } from "../utils/wallSnap";

type DistanceGuidesLayerProps = {
  guides: DistanceGuide[];
  scale: number;
};

/**
 * 선택·이동 중인 가구에서 주변 벽·이웃 가구까지의 실시간 거리(mm) 가이드선을 2D 캔버스에 표시한다.
 */
export function DistanceGuidesLayer({ guides, scale }: DistanceGuidesLayerProps) {
  if (guides.length === 0) return null;

  const inv = 1 / Math.max(0.02, scale);
  const strokeWidth = 1.4 * inv;
  const fontSize = 11 * inv;
  const padX = 6 * inv;
  const padY = 3 * inv;
  const dash = [6 * inv, 4 * inv];

  return (
    <Layer listening={false}>
      {guides.map((guide) => {
        const color = guide.targetKind === "furniture" ? "#2563eb" : "#c2592c";
        const midX = (guide.start.x + guide.end.x) / 2;
        const midY = (guide.start.y + guide.end.y) / 2;
        const label = `${guide.distanceMm} mm`;
        const boxW = (label.length * 6.8 + 10) * inv;
        const boxH = fontSize + padY * 2;

        return (
          <Group key={guide.direction}>
            <Line
              points={[guide.start.x, guide.start.y, guide.end.x, guide.end.y]}
              stroke={color}
              strokeWidth={strokeWidth}
              dash={dash}
              opacity={0.9}
            />
            <Rect
              x={midX - boxW / 2}
              y={midY - boxH / 2}
              width={boxW}
              height={boxH}
              fill="#ffffff"
              stroke={color}
              strokeWidth={1 * inv}
              cornerRadius={4 * inv}
              opacity={0.95}
            />
            <Text
              x={midX - boxW / 2 + padX / 2}
              y={midY - boxH / 2 + padY}
              width={boxW - padX}
              text={label}
              fontSize={fontSize}
              fontStyle="bold"
              fill={color}
              align="center"
            />
          </Group>
        );
      })}
    </Layer>
  );
}
