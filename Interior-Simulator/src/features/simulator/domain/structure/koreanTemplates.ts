import { detectRoomRegions, pointInPolygon } from "./geometry";
import type {
  FloorStructure,
  Opening,
  RoomUsage,
  Vec2,
  Wall,
  WallKind,
} from "./types";
import { MANUAL_SOURCE } from "./types";

const CEILING = 2350;

function makeWall(
  prefix: string,
  id: string,
  start: Vec2,
  end: Vec2,
  kind: WallKind = "interior"
): Wall {
  return {
    id: `${prefix}-${id}`,
    start,
    end,
    thickness: kind === "exterior" ? 200 : 120,
    height: CEILING,
    kind,
    source: { ...MANUAL_SOURCE },
  };
}

function makeOpening(
  prefix: string,
  id: string,
  kind: "door" | "window" | "passage",
  wallId: string,
  offset: number,
  width: number,
  extra: Partial<Opening> = {}
): Opening {
  return {
    id: `${prefix}-${id}`,
    kind,
    wallId: `${prefix}-${wallId}`,
    offset,
    width,
    height: kind === "window" ? 1300 : 2100,
    sillHeight: kind === "window" ? 800 : 0,
    ...(kind === "door" ? { doorType: "swing" as const } : {}),
    source: { ...MANUAL_SOURCE },
    ...extra,
  };
}

function buildTemplate(params: {
  id: string;
  name: string;
  walls: Wall[];
  openings: Opening[];
  roomLabels: Array<{ point: Vec2; name: string; usage: RoomUsage }>;
}): FloorStructure {
  let index = 0;
  const rooms = detectRoomRegions(params.walls, {
    idFactory: () => `${params.id}-room-${(index += 1)}`,
  }).map((room) => {
    const label = params.roomLabels.find((item) =>
      pointInPolygon(item.point, room.polygon)
    );
    return label ? { ...room, name: label.name, usage: label.usage } : room;
  });

  return {
    id: params.id,
    name: params.name,
    elevation: 0,
    ceilingHeight: CEILING,
    walls: params.walls,
    rooms,
    openings: params.openings,
  };
}

/** 1. 원룸·오피스텔 24㎡ (7평) — 4000×6000mm, 분리형 욕실·현관·원룸 메인 */
export function createStudio24StructureFixture(): FloorStructure {
  const P = "tpl-studio24";
  const walls: Wall[] = [
    // 외벽 (4000×6000, 좌하단 욕실 분기점 x=1800, y=4200 포함)
    makeWall(P, "e-top", { x: 0, y: 0 }, { x: 4000, y: 0 }, "exterior"),
    makeWall(P, "e-right", { x: 4000, y: 0 }, { x: 4000, y: 6000 }, "exterior"),
    makeWall(P, "e-bot-r", { x: 4000, y: 6000 }, { x: 1800, y: 6000 }, "exterior"),
    makeWall(P, "e-bot-l", { x: 1800, y: 6000 }, { x: 0, y: 6000 }, "exterior"),
    makeWall(P, "e-left-b", { x: 0, y: 6000 }, { x: 0, y: 4200 }, "exterior"),
    makeWall(P, "e-left-t", { x: 0, y: 4200 }, { x: 0, y: 0 }, "exterior"),
    // 욕실 내벽
    makeWall(P, "i-bath-top", { x: 0, y: 4200 }, { x: 1800, y: 4200 }, "interior"),
    makeWall(P, "i-bath-right", { x: 1800, y: 4200 }, { x: 1800, y: 6000 }, "interior"),
  ];
  const openings: Opening[] = [
    makeOpening(P, "win-main", "window", "e-top", 600, 2800),
    makeOpening(P, "door-entry", "door", "e-bot-r", 700, 900),
    makeOpening(P, "door-bath", "door", "i-bath-right", 500, 750),
  ];
  return buildTemplate({
    id: P,
    name: "원룸·오피스텔 24㎡",
    walls,
    openings,
    roomLabels: [
      { point: { x: 2000, y: 2000 }, name: "거실·침실", usage: "living" },
      { point: { x: 900, y: 5100 }, name: "욕실", usage: "bathroom" },
    ],
  });
}

/** 2. 투룸 신혼집 46㎡ (14평) — 7000×6600mm, 안방·거실주방·욕실·발코니 */
export function createTwoRoom46StructureFixture(): FloorStructure {
  const P = "tpl-tworoom46";
  const walls: Wall[] = [
    // 외벽 (x=3200 분기, y=4200 / y=5400 분기)
    makeWall(P, "e-top-l", { x: 0, y: 0 }, { x: 3200, y: 0 }, "exterior"),
    makeWall(P, "e-top-r", { x: 3200, y: 0 }, { x: 7000, y: 0 }, "exterior"),
    makeWall(P, "e-right-t", { x: 7000, y: 0 }, { x: 7000, y: 5400 }, "exterior"),
    makeWall(P, "e-right-b", { x: 7000, y: 5400 }, { x: 7000, y: 6600 }, "exterior"),
    makeWall(P, "e-bot", { x: 7000, y: 6600 }, { x: 0, y: 6600 }, "exterior"),
    makeWall(P, "e-left-b", { x: 0, y: 6600 }, { x: 0, y: 5400 }, "exterior"),
    makeWall(P, "e-left-m", { x: 0, y: 5400 }, { x: 0, y: 3400 }, "exterior"),
    makeWall(P, "e-left-t", { x: 0, y: 3400 }, { x: 0, y: 0 }, "exterior"),
    // 내부 구획: 좌상단 안방(3200×3400), 좌중간 욕실(3200×2000), 우측 거실·주방(3800×5400), 하단 발코니(7000×1200)
    makeWall(P, "i-mid-t", { x: 3200, y: 0 }, { x: 3200, y: 3400 }, "interior"),
    makeWall(P, "i-mid-b", { x: 3200, y: 3400 }, { x: 3200, y: 5400 }, "interior"),
    makeWall(P, "i-bath-top", { x: 0, y: 3400 }, { x: 3200, y: 3400 }, "interior"),
    makeWall(P, "i-balc-l", { x: 0, y: 5400 }, { x: 3200, y: 5400 }, "interior"),
    makeWall(P, "i-balc-r", { x: 3200, y: 5400 }, { x: 7000, y: 5400 }, "interior"),
  ];
  const openings: Opening[] = [
    makeOpening(P, "door-entry", "door", "e-top-r", 500, 950),
    makeOpening(P, "win-bed", "window", "e-top-l", 600, 1800),
    makeOpening(P, "door-bed", "door", "i-mid-t", 2200, 850),
    makeOpening(P, "door-bath", "door", "i-mid-b", 600, 750),
    makeOpening(P, "door-balc", "door", "i-balc-r", 700, 2200, {
      doorType: "sliding",
    }),
    makeOpening(P, "win-balc", "window", "e-bot", 800, 5400),
  ];
  return buildTemplate({
    id: P,
    name: "투룸 신혼집 46㎡",
    walls,
    openings,
    roomLabels: [
      { point: { x: 1600, y: 1700 }, name: "안방", usage: "bedroom" },
      { point: { x: 1600, y: 4400 }, name: "욕실", usage: "bathroom" },
      { point: { x: 5100, y: 2700 }, name: "거실·주방", usage: "living" },
      { point: { x: 3500, y: 6000 }, name: "발코니", usage: "balcony" },
    ],
  });
}

/** 3. 59㎡ (25평) 3Bay 판상형 아파트 — 8400×7200mm, 방 3·거실주방·욕실 2·발코니 */
export function createApartment59StructureFixture(): FloorStructure {
  const P = "tpl-apt59";
  // 그리드 교차점: x = 0, 2800, 5600, 8400 / y = 0, 3000, 6000, 7200
  const walls: Wall[] = [
    // 상단 외벽
    makeWall(P, "e-top-1", { x: 0, y: 0 }, { x: 2800, y: 0 }, "exterior"),
    makeWall(P, "e-top-2", { x: 2800, y: 0 }, { x: 5600, y: 0 }, "exterior"),
    makeWall(P, "e-top-3", { x: 5600, y: 0 }, { x: 8400, y: 0 }, "exterior"),
    // 우측 외벽
    makeWall(P, "e-r-1", { x: 8400, y: 0 }, { x: 8400, y: 3000 }, "exterior"),
    makeWall(P, "e-r-2", { x: 8400, y: 3000 }, { x: 8400, y: 6000 }, "exterior"),
    makeWall(P, "e-r-3", { x: 8400, y: 6000 }, { x: 8400, y: 7200 }, "exterior"),
    // 하단 외벽
    makeWall(P, "e-bot", { x: 8400, y: 7200 }, { x: 0, y: 7200 }, "exterior"),
    // 좌측 외벽
    makeWall(P, "e-l-3", { x: 0, y: 7200 }, { x: 0, y: 6000 }, "exterior"),
    makeWall(P, "e-l-2", { x: 0, y: 6000 }, { x: 0, y: 3000 }, "exterior"),
    makeWall(P, "e-l-1", { x: 0, y: 3000 }, { x: 0, y: 0 }, "exterior"),
    // 내부 가로줄 (y=3000, y=6000)
    makeWall(P, "i-h1-1", { x: 0, y: 3000 }, { x: 2800, y: 3000 }, "interior"),
    makeWall(P, "i-h1-3", { x: 5600, y: 3000 }, { x: 8400, y: 3000 }, "interior"),
    makeWall(P, "i-h2-1", { x: 0, y: 6000 }, { x: 2800, y: 6000 }, "interior"),
    makeWall(P, "i-h2-2", { x: 2800, y: 6000 }, { x: 5600, y: 6000 }, "interior"),
    makeWall(P, "i-h2-3", { x: 5600, y: 6000 }, { x: 8400, y: 6000 }, "interior"),
    // 내부 세로줄 (x=2800, x=5600)
    makeWall(P, "i-v1-1", { x: 2800, y: 0 }, { x: 2800, y: 3000 }, "interior"),
    makeWall(P, "i-v1-2", { x: 2800, y: 3000 }, { x: 2800, y: 6000 }, "interior"),
    makeWall(P, "i-v2-1", { x: 5600, y: 0 }, { x: 5600, y: 3000 }, "interior"),
    makeWall(P, "i-v2-2", { x: 5600, y: 3000 }, { x: 5600, y: 6000 }, "interior"),
  ];
  const openings: Opening[] = [
    makeOpening(P, "door-entry", "door", "e-top-2", 900, 950),
    makeOpening(P, "win-r2", "window", "e-top-1", 500, 1600),
    makeOpening(P, "win-r3", "window", "e-top-3", 500, 1600),
    makeOpening(P, "door-bath", "door", "i-v1-1", 1900, 750),
    makeOpening(P, "door-master", "door", "i-v1-2", 600, 850),
    makeOpening(P, "door-r2", "door", "i-v2-1", 1800, 850),
    makeOpening(P, "door-r3", "door", "i-v2-2", 600, 850),
    makeOpening(P, "door-balc", "door", "i-h2-2", 300, 2200, {
      doorType: "sliding",
    }),
    makeOpening(P, "win-balc", "window", "e-bot", 600, 7200),
  ];
  return buildTemplate({
    id: P,
    name: "59㎡ 3Bay 판상형 아파트",
    walls,
    openings,
    roomLabels: [
      { point: { x: 1400, y: 1500 }, name: "욕실", usage: "bathroom" },
      { point: { x: 1400, y: 4500 }, name: "안방", usage: "bedroom" },
      { point: { x: 4200, y: 3000 }, name: "거실·주방", usage: "living" },
      { point: { x: 7000, y: 1500 }, name: "방 2", usage: "bedroom" },
      { point: { x: 7000, y: 4500 }, name: "방 3", usage: "bedroom" },
      { point: { x: 4200, y: 6600 }, name: "발코니", usage: "balcony" },
    ],
  });
}

/** 4. 84㎡ (34평) 타워형(양면개방) 아파트 — 9200×9200mm, 코너 거실 + 방 3 + 욕실 2 */
export function createApartment84TowerStructureFixture(): FloorStructure {
  const P = "tpl-apt84-tower";
  // 교차점: x = 0, 3600, 6200, 9200 / y = 0, 3400, 5600, 9200
  const walls: Wall[] = [
    makeWall(P, "e-top-1", { x: 0, y: 0 }, { x: 3600, y: 0 }, "exterior"),
    makeWall(P, "e-top-2", { x: 3600, y: 0 }, { x: 6200, y: 0 }, "exterior"),
    makeWall(P, "e-top-3", { x: 6200, y: 0 }, { x: 9200, y: 0 }, "exterior"),
    makeWall(P, "e-r-1", { x: 9200, y: 0 }, { x: 9200, y: 3400 }, "exterior"),
    makeWall(P, "e-r-2", { x: 9200, y: 3400 }, { x: 9200, y: 9200 }, "exterior"),
    makeWall(P, "e-bot-r", { x: 9200, y: 9200 }, { x: 3600, y: 9200 }, "exterior"),
    makeWall(P, "e-bot-l", { x: 3600, y: 9200 }, { x: 0, y: 9200 }, "exterior"),
    makeWall(P, "e-l-3", { x: 0, y: 9200 }, { x: 0, y: 5600 }, "exterior"),
    makeWall(P, "e-l-2", { x: 0, y: 5600 }, { x: 0, y: 3400 }, "exterior"),
    makeWall(P, "e-l-1", { x: 0, y: 3400 }, { x: 0, y: 0 }, "exterior"),
    // 내부 구획: 우하단 양면개방 거실·주방(5600×5800), 좌하단 안방(3600×3600), 좌중간 욕실(3600×2200), 좌상단 방2(3600×3400), 우상단 방3(3000×3400)
    makeWall(P, "i-v1-1", { x: 3600, y: 0 }, { x: 3600, y: 3400 }, "interior"),
    makeWall(P, "i-v1-2", { x: 3600, y: 3400 }, { x: 3600, y: 5600 }, "interior"),
    makeWall(P, "i-v1-3", { x: 3600, y: 5600 }, { x: 3600, y: 9200 }, "interior"),
    makeWall(P, "i-v2-1", { x: 6200, y: 0 }, { x: 6200, y: 3400 }, "interior"),
    makeWall(P, "i-h1-l", { x: 0, y: 3400 }, { x: 3600, y: 3400 }, "interior"),
    makeWall(P, "i-h1-r", { x: 6200, y: 3400 }, { x: 9200, y: 3400 }, "interior"),
    makeWall(P, "i-h2-l", { x: 0, y: 5600 }, { x: 3600, y: 5600 }, "interior"),
  ];
  const openings: Opening[] = [
    makeOpening(P, "door-entry", "door", "e-top-2", 800, 1000),
    makeOpening(P, "win-corner-s", "window", "e-bot-r", 700, 4200),
    makeOpening(P, "win-corner-e", "window", "e-r-2", 800, 4000),
    makeOpening(P, "win-master", "window", "e-bot-l", 600, 2200),
    makeOpening(P, "win-r2", "window", "e-top-1", 700, 2000),
    makeOpening(P, "win-r3", "window", "e-top-3", 500, 1800),
    makeOpening(P, "door-r2", "door", "i-v1-1", 2100, 850),
    makeOpening(P, "door-bath", "door", "i-v1-2", 700, 750),
    makeOpening(P, "door-master", "door", "i-v1-3", 600, 900),
    makeOpening(P, "door-r3", "door", "i-v2-1", 2100, 850),
  ];
  return buildTemplate({
    id: P,
    name: "84㎡ 타워형(양면개방) 아파트",
    walls,
    openings,
    roomLabels: [
      { point: { x: 1800, y: 1700 }, name: "방 2", usage: "bedroom" },
      { point: { x: 1800, y: 4500 }, name: "욕실", usage: "bathroom" },
      { point: { x: 1800, y: 7400 }, name: "안방", usage: "bedroom" },
      { point: { x: 7700, y: 1700 }, name: "방 3", usage: "bedroom" },
      { point: { x: 6400, y: 6400 }, name: "양면 거실·주방", usage: "living" },
    ],
  });
}

/** 5. 114㎡ (43평) 4Bay 대형 아파트 — 11600×9600mm, 방 4·거실주방·욕실 2·발코니 */
export function createApartment114StructureFixture(): FloorStructure {
  const P = "tpl-apt114";
  // 교차점: x = 0, 3200, 6200, 8900, 11600 / y = 0, 3600, 8200, 9600
  const walls: Wall[] = [
    // 상단 외벽
    makeWall(P, "e-top-1", { x: 0, y: 0 }, { x: 3200, y: 0 }, "exterior"),
    makeWall(P, "e-top-2", { x: 3200, y: 0 }, { x: 6200, y: 0 }, "exterior"),
    makeWall(P, "e-top-3", { x: 6200, y: 0 }, { x: 8900, y: 0 }, "exterior"),
    makeWall(P, "e-top-4", { x: 8900, y: 0 }, { x: 11600, y: 0 }, "exterior"),
    // 우측 외벽
    makeWall(P, "e-r-1", { x: 11600, y: 0 }, { x: 11600, y: 3600 }, "exterior"),
    makeWall(P, "e-r-2", { x: 11600, y: 3600 }, { x: 11600, y: 8200 }, "exterior"),
    makeWall(P, "e-r-3", { x: 11600, y: 8200 }, { x: 11600, y: 9600 }, "exterior"),
    // 하단 외벽
    makeWall(P, "e-bot", { x: 11600, y: 9600 }, { x: 0, y: 9600 }, "exterior"),
    // 좌측 외벽
    makeWall(P, "e-l-3", { x: 0, y: 9600 }, { x: 0, y: 8200 }, "exterior"),
    makeWall(P, "e-l-2", { x: 0, y: 8200 }, { x: 0, y: 3600 }, "exterior"),
    makeWall(P, "e-l-1", { x: 0, y: 3600 }, { x: 0, y: 0 }, "exterior"),
    // 내부 가로줄 (y=3600, y=8200)
    makeWall(P, "i-h1-1", { x: 0, y: 3600 }, { x: 3200, y: 3600 }, "interior"),
    makeWall(P, "i-h1-3", { x: 6200, y: 3600 }, { x: 8900, y: 3600 }, "interior"),
    makeWall(P, "i-h1-4", { x: 8900, y: 3600 }, { x: 11600, y: 3600 }, "interior"),
    makeWall(P, "i-h2-1", { x: 0, y: 8200 }, { x: 3200, y: 8200 }, "interior"),
    makeWall(P, "i-h2-2", { x: 3200, y: 8200 }, { x: 6200, y: 8200 }, "interior"),
    makeWall(P, "i-h2-3", { x: 6200, y: 8200 }, { x: 8900, y: 8200 }, "interior"),
    makeWall(P, "i-h2-4", { x: 8900, y: 8200 }, { x: 11600, y: 8200 }, "interior"),
    // 내부 세로줄 (x=3200, x=6200, x=8900)
    makeWall(P, "i-v1-1", { x: 3200, y: 0 }, { x: 3200, y: 3600 }, "interior"),
    makeWall(P, "i-v1-2", { x: 3200, y: 3600 }, { x: 3200, y: 8200 }, "interior"),
    makeWall(P, "i-v2-1", { x: 6200, y: 0 }, { x: 6200, y: 3600 }, "interior"),
    makeWall(P, "i-v2-2", { x: 6200, y: 3600 }, { x: 6200, y: 8200 }, "interior"),
    makeWall(P, "i-v3-1", { x: 8900, y: 0 }, { x: 8900, y: 3600 }, "interior"),
    makeWall(P, "i-v3-2", { x: 8900, y: 3600 }, { x: 8900, y: 8200 }, "interior"),
  ];
  const openings: Opening[] = [
    makeOpening(P, "door-entry", "door", "e-top-2", 1000, 1000),
    makeOpening(P, "win-bath", "window", "e-top-1", 800, 1200),
    makeOpening(P, "win-alpha", "window", "e-top-3", 500, 1600),
    makeOpening(P, "win-r4", "window", "e-top-4", 500, 1600),
    makeOpening(P, "door-bath", "door", "i-v1-1", 2300, 750),
    makeOpening(P, "door-master", "door", "i-v1-2", 800, 900),
    makeOpening(P, "door-alpha", "door", "i-v2-1", 2200, 850),
    makeOpening(P, "door-r2", "door", "i-v2-2", 800, 850),
    makeOpening(P, "door-r3", "door", "i-h1-4", 900, 850),
    makeOpening(P, "door-r4", "door", "i-v3-1", 2200, 850),
    makeOpening(P, "door-balc", "door", "i-h2-2", 300, 2400, {
      doorType: "sliding",
    }),
    makeOpening(P, "win-balc", "window", "e-bot", 800, 10000),
  ];
  return buildTemplate({
    id: P,
    name: "114㎡ 4Bay 대형 아파트",
    walls,
    openings,
    roomLabels: [
      { point: { x: 1600, y: 1800 }, name: "욕실", usage: "bathroom" },
      { point: { x: 1600, y: 5900 }, name: "안방", usage: "bedroom" },
      { point: { x: 4700, y: 4100 }, name: "거실·주방", usage: "living" },
      { point: { x: 7550, y: 1800 }, name: "알파룸", usage: "other" },
      { point: { x: 7550, y: 5900 }, name: "방 2", usage: "bedroom" },
      { point: { x: 10250, y: 1800 }, name: "드레스룸", usage: "other" },
      { point: { x: 10250, y: 5900 }, name: "방 3", usage: "bedroom" },
      { point: { x: 5800, y: 8900 }, name: "광폭 발코니", usage: "balcony" },
    ],
  });
}
