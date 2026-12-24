import { Arrow, Circle, Group, Layer, Line, Rect, Text } from "react-konva";
import type Konva from "konva";
import type { SelectedStructureEntity } from "../store/slices/structureSlice";
import type {
  FloorStructure,
  Opening,
  RoomRegion,
  StructureIssue,
  Vec2,
  Wall,
  WallEndpoint,
} from "../domain/structure";
import type { MaterialAssignment } from "../domain/scenario";
import {
  doorLeafDirection,
  doorSwingArc,
  doorSwingGeometry,
  inwardNormal,
  pointAlongWall,
  polygonArea,
  polygonCentroid,
  projectPointToWall,
  resolvedDoorDetails,
  slidingDoorDirection,
  wallLength,
  wallNormal,
} from "../domain/structure";
import { shouldShowWallDimension } from "./dimensionVisibility";

type StructureLayerProps = {
  structure: FloorStructure;
  issues: StructureIssue[];
  selected: SelectedStructureEntity;
  scale: number;
  interactive?: boolean;
  materials?: MaterialAssignment[];
  onSelect: (entity: SelectedStructureEntity) => void;
  onMoveEndpoint: (
    wallId: string,
    endpoint: WallEndpoint,
    point: Vec2
  ) => void;
  onMoveOpening: (openingId: string, offset: number) => void;
  /** 가구에 막혀 끝까지 열리지 않는 문 id. 문짝과 열림 범위를 빨갛게 표시한다. */
  blockedOpeningIds?: ReadonlySet<string>;
};

const BLOCKED_DOOR_COLOR = "#dc2626";

function roomPoints(polygon: Vec2[]): number[] {
  return polygon.flatMap((point) => [point.x, point.y]);
}

function roomBoundingSize(polygon: Vec2[]): { width: number; height: number } {
  if (polygon.length === 0) return { width: 0, height: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of polygon) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.y > maxY) maxY = point.y;
  }
  return { width: maxX - minX, height: maxY - minY };
}

function RoomLabel({ room, scale }: { room: RoomRegion; scale: number }) {
  const { width, height } = roomBoundingSize(room.polygon);
  if (width * scale < 56 || height * scale < 30) return null;
  const center = polygonCentroid(room.polygon);
  const areaSqm = polygonArea(room.polygon) / 1_000_000;
  const labelWidth = Math.min(width * 0.86, 132 / scale);
  const titleSize = 11 / scale;
  const areaSize = 10 / scale;
  return (
    <Group x={center.x} y={center.y} listening={false}>
      <Text
        x={-labelWidth / 2}
        y={-12 / scale}
        width={labelWidth}
        align="center"
        text={room.name}
        fontSize={titleSize}
        fontStyle="bold"
        fill="#44403c"
        ellipsis
        wrap="none"
      />
      {areaSqm > 0.1 && (
        <Text
          x={-labelWidth / 2}
          y={2 / scale}
          width={labelWidth}
          align="center"
          text={`${areaSqm.toFixed(1)}㎡`}
          fontSize={areaSize}
          fill="#78716c"
        />
      )}
    </Group>
  );
}

function WallNode({
  wall,
  selected,
  scale,
  onSelect,
  onMoveEndpoint,
  color,
}: {
  wall: Wall;
  selected: boolean;
  scale: number;
  onSelect: () => void;
  onMoveEndpoint: (endpoint: WallEndpoint, point: Vec2) => void;
  color?: string;
}) {
  const normal = wallNormal(wall);
  const midpoint = pointAlongWall(wall, wallLength(wall) / 2);
  const labelPosition = {
    x: midpoint.x + normal.x * (wall.thickness / 2 + 18 / scale),
    y: midpoint.y + normal.y * (wall.thickness / 2 + 18 / scale),
  };

  const endpoint = (kind: WallEndpoint, point: Vec2) => (
    <Circle
      key={kind}
      x={point.x}
      y={point.y}
      radius={8 / scale}
      fill="#ffffff"
      stroke="#c2592c"
      strokeWidth={2 / scale}
      draggable
      onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) =>
        onMoveEndpoint(kind, {
          x: event.target.x(),
          y: event.target.y(),
        })
      }
    />
  );

  const lengthMm = wallLength(wall);
  const showDimension = shouldShowWallDimension({
    lengthMm,
    scale,
    kind: wall.kind,
    selected,
  });
  const labelWidth = 66 / scale;
  const labelHeight = 18 / scale;

  return (
    <Group>
      <Line
        points={[wall.start.x, wall.start.y, wall.end.x, wall.end.y]}
        stroke={
          selected
            ? "#c2592c"
            : color ?? (wall.kind === "exterior" ? "#292524" : "#57534e")
        }
        strokeWidth={wall.thickness}
        lineCap="square"
        lineJoin="miter"
        hitStrokeWidth={Math.max(wall.thickness, 18 / scale)}
        onClick={(event) => {
          event.cancelBubble = true;
          onSelect();
        }}
        onTap={(event) => {
          event.cancelBubble = true;
          onSelect();
        }}
      />
      {showDimension && (
        <Group
          x={labelPosition.x}
          y={labelPosition.y}
          listening={false}
        >
          <Rect
            x={-labelWidth / 2}
            y={-labelHeight / 2}
            width={labelWidth}
            height={labelHeight}
            cornerRadius={5 / scale}
            fill={selected ? "#c2592c" : "rgba(255, 255, 255, 0.92)"}
            stroke={selected ? "#c2592c" : "#e7e1d8"}
            strokeWidth={1 / scale}
          />
          <Text
            x={-labelWidth / 2}
            y={-5.5 / scale}
            width={labelWidth}
            align="center"
            text={`${Math.round(lengthMm)} mm`}
            fontSize={10.5 / scale}
            fontStyle={selected ? "bold" : "normal"}
            fill={selected ? "#ffffff" : "#44403c"}
          />
        </Group>
      )}
      {selected && endpoint("start", wall.start)}
      {selected && endpoint("end", wall.end)}
    </Group>
  );
}

/** 문짝과 열림 범위. 여닫이는 열린 문짝과 호, 미닫이는 방 쪽에 겹친 문짝과 미는 방향. */
function DoorSymbol({
  opening,
  wall,
  structure,
  center,
  scale,
  color,
}: {
  opening: Opening;
  wall: Wall;
  structure: FloorStructure;
  center: Vec2;
  scale: number;
  color: string;
}) {
  const local = (point: Vec2) => [point.x - center.x, point.y - center.y];
  const details = resolvedDoorDetails(opening);

  if (details.doorType === "sliding") {
    const inward = inwardNormal(opening, wall, structure);
    const shift = wall.thickness / 2 + details.thickness;
    const along = slidingDoorDirection(opening, wall);
    const panelStart = pointAlongWall(wall, opening.offset);
    const panelEnd = pointAlongWall(wall, opening.offset + opening.width);
    const panel = [panelStart, panelEnd].map((point) => ({
      x: point.x + inward.x * shift,
      y: point.y + inward.y * shift,
    }));
    const arrowLength = Math.min(opening.width * 0.4, 400);
    const arrowStart = {
      x: (panel[0].x + panel[1].x) / 2,
      y: (panel[0].y + panel[1].y) / 2,
    };
    const arrowEnd = {
      x: arrowStart.x + along.x * arrowLength,
      y: arrowStart.y + along.y * arrowLength,
    };
    return (
      <Group listening={false}>
        <Line
          points={panel.flatMap(local)}
          stroke={color}
          strokeWidth={Math.max(details.thickness, 3 / scale)}
          lineCap="butt"
        />
        <Arrow
          points={[...local(arrowStart), ...local(arrowEnd)]}
          stroke={color}
          fill={color}
          strokeWidth={2 / scale}
          pointerLength={10 / scale}
          pointerWidth={8 / scale}
        />
      </Group>
    );
  }

  const geometry = doorSwingGeometry(opening, wall, structure);
  const open = doorLeafDirection(geometry, geometry.openAngle);
  const leafEnd = {
    x: geometry.hinge.x + open.x * geometry.radius,
    y: geometry.hinge.y + open.y * geometry.radius,
  };
  return (
    <Group listening={false}>
      <Line
        points={doorSwingArc(geometry).flatMap(local)}
        stroke={color}
        strokeWidth={1.5 / scale}
        dash={[8 / scale, 6 / scale]}
        opacity={0.8}
      />
      <Line
        points={[...local(geometry.hinge), ...local(leafEnd)]}
        stroke={color}
        strokeWidth={Math.max(details.thickness, 3 / scale)}
        lineCap="butt"
      />
    </Group>
  );
}

function OpeningNode({
  opening,
  wall,
  structure,
  selected,
  blocked,
  scale,
  onSelect,
  onMove,
}: {
  opening: Opening;
  wall: Wall;
  structure: FloorStructure;
  selected: boolean;
  blocked: boolean;
  scale: number;
  onSelect: () => void;
  onMove: (offset: number) => void;
}) {
  const start = pointAlongWall(wall, opening.offset);
  const end = pointAlongWall(wall, opening.offset + opening.width);
  const center = pointAlongWall(wall, opening.offset + opening.width / 2);
  const color =
    opening.kind === "door"
      ? "#d97706"
      : opening.kind === "window"
        ? "#0284c7"
        : "#16a34a";

  return (
    <Group
      x={center.x}
      y={center.y}
      draggable
      onClick={(event) => {
        event.cancelBubble = true;
        onSelect();
      }}
      onTap={(event) => {
        event.cancelBubble = true;
        onSelect();
      }}
      onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) => {
        const projection = projectPointToWall(
          { x: event.target.x(), y: event.target.y() },
          wall
        );
        event.target.position(center);
        onMove(
          Math.max(
            0,
            Math.min(wallLength(wall) - opening.width, projection.offset - opening.width / 2)
          )
        );
      }}
    >
      {opening.kind === "door" && (
        <DoorSymbol
          opening={opening}
          wall={wall}
          structure={structure}
          center={center}
          scale={scale}
          color={blocked ? BLOCKED_DOOR_COLOR : color}
        />
      )}
      <Line
        points={[
          start.x - center.x,
          start.y - center.y,
          end.x - center.x,
          end.y - center.y,
        ]}
        stroke={color}
        strokeWidth={(selected ? 8 : 5) / scale}
        lineCap="round"
        hitStrokeWidth={18 / scale}
      />
      <Circle
        radius={selected ? 6 / scale : 4 / scale}
        fill="#ffffff"
        stroke={color}
        strokeWidth={2 / scale}
      />
    </Group>
  );
}

export function StructureLayer({
  structure,
  issues,
  selected,
  scale,
  interactive = true,
  materials = [],
  onSelect,
  onMoveEndpoint,
  onMoveOpening,
  blockedOpeningIds,
}: StructureLayerProps) {
  const materialColor = (
    targetId: string,
    surface: "wall" | "floor",
    fallback: string
  ) =>
    materials.find(
      (material) =>
        material.surface === surface &&
        (material.targetId === targetId ||
          material.targetId === `all-${surface}s`)
    )?.color ?? fallback;
  return (
    <Layer listening={interactive}>
      {structure.rooms.map((room) => (
        <Group key={room.id}>
          <Line
            points={roomPoints(room.polygon)}
            closed
            fill={materialColor(
              room.id,
              "floor",
              room.floorColor ?? "#f5efe4"
            )}
            opacity={0.58}
            stroke={
              selected?.kind === "structure-room" && selected.id === room.id
                ? "#c2592c"
                : "#d6cdc0"
            }
            strokeWidth={selected?.id === room.id ? 3 / scale : 1 / scale}
            onClick={(event) => {
              event.cancelBubble = true;
              onSelect({ kind: "structure-room", id: room.id });
            }}
            onTap={(event) => {
              event.cancelBubble = true;
              onSelect({ kind: "structure-room", id: room.id });
            }}
          />
          <RoomLabel room={room} scale={scale} />
        </Group>
      ))}

      {structure.walls.map((wall) => (
        <WallNode
          key={wall.id}
          wall={wall}
          scale={scale}
          selected={selected?.kind === "wall" && selected.id === wall.id}
          onSelect={() => onSelect({ kind: "wall", id: wall.id })}
          onMoveEndpoint={(endpoint, point) =>
            onMoveEndpoint(wall.id, endpoint, point)
          }
          color={materialColor(
            wall.id,
            "wall",
            wall.kind === "exterior" ? "#293241" : "#52606d"
          )}
        />
      ))}

      {structure.openings.map((opening) => {
        const wall = structure.walls.find(
          (candidate) => candidate.id === opening.wallId
        );
        if (!wall) return null;
        return (
          <OpeningNode
            key={opening.id}
            opening={opening}
            wall={wall}
            structure={structure}
            blocked={blockedOpeningIds?.has(opening.id) ?? false}
            scale={scale}
            selected={
              selected?.kind === "structure-opening" &&
              selected.id === opening.id
            }
            onSelect={() =>
              onSelect({ kind: "structure-opening", id: opening.id })
            }
            onMove={(offset) => onMoveOpening(opening.id, offset)}
          />
        );
      })}

      {issues
        .filter((issue) => issue.position)
        .map((issue) => (
          <Group key={issue.id} x={issue.position?.x} y={issue.position?.y}>
            <Circle
              radius={8 / scale}
              fill={issue.severity === "error" ? "#dc2626" : "#f59e0b"}
              opacity={0.9}
            />
            <Text
              x={-5 / scale}
              y={-7 / scale}
              width={10 / scale}
              text="!"
              align="center"
              fontStyle="bold"
              fontSize={12 / scale}
              fill="#ffffff"
              listening={false}
            />
          </Group>
        ))}
    </Layer>
  );
}
