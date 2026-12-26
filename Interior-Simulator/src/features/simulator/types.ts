export type Unit = "mm" | "cm";
export type WallSide = "north" | "east" | "south" | "west";
export type DoorType = "swing" | "sliding";
export type DoorHinge = "left" | "right";
export type DoorSwing = "inward" | "outward";
export type DoorSlideDirection = "left" | "right";
export type ViewMode = "2d" | "3d" | "split";
export type DimensionHorizontalSide = "top" | "bottom";
export type DimensionVerticalSide = "left" | "right";
export type DimensionPlacement = {
  horizontalSide: DimensionHorizontalSide;
  verticalSide: DimensionVerticalSide;
};

export type Room = {
  width: number;
  height: number;
  wallThickness: number;
  ceilingHeight: number;
  gridSize: number;
  snapEnabled: boolean;
  displayUnit: Unit;
  wallColor?: string;
  floorColor?: string;
};

export type ItemCategory = "furniture" | "appliance" | "electronics" | "fixture";

export type FurnitureType =
  // Furniture
  | "bed" | "desk" | "chair" | "closet" | "display-cabinet" | "bookshelf" | "sofa" | "table"
  | "tv-stand" | "coffee-table" | "nightstand" | "vanity" | "dresser"
  | "kitchen-island" | "shoe-cabinet" | "rug" | "floor-lamp" | "plant"
  | "sectional-sofa" | "recliner" | "bunk-bed" | "wardrobe-rack" | "mirror"
  | "sideboard" | "bar-stool" | "round-table" | "l-desk" | "kitchen-cabinet"
  | "piano" | "treadmill" | "pet-house"
  // Appliances
  | "refrigerator" | "washing-machine" | "dryer" | "dishwasher" | "oven" | "microwave"
  | "kimchi-fridge" | "styler"
  // Electronics
  | "tv" | "air-conditioner" | "air-purifier" | "humidifier" | "monitor-stand" | "monitor-arm"
  // Fixtures
  | "sink" | "toilet" | "bathtub" | "shower" | "bathroom-vanity"
  // Custom
  | "custom";

export type CustomItemDefinition = {
  id: string;
  name: string;
  category: ItemCategory;
  type: FurnitureType;
  width: number;
  depth: number;
  height: number;
  innerWidth?: number;
  innerDepth?: number;
  innerHeight?: number;
};

export type FurnitureItem = {
  id: string;
  type: FurnitureType;
  category: ItemCategory;
  name: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  rotation: number;
  color?: string;
  zIndex: number;
  locked: boolean;
  pivoted?: boolean;
  parentId?: string;
  attachOffsetX?: number;
  attachOffsetY?: number;
  monitorInches?: number;
};

export type ItemDefinition = {
  id: string;
  type: FurnitureType;
  category: ItemCategory;
  label: string;
  name: string;
  width: number;
  depth: number;
  height: number;
  defaultColor?: string;
  tags: string[];
  keywords: string[];
};

export type Door = {
  id: string;
  wall: WallSide;
  offset: number;
  width: number;
  height: number;
  doorType: DoorType;
  hinge: DoorHinge;
  swing: DoorSwing;
  slideDirection: DoorSlideDirection;
  openAngle: number;
  thickness: number;
  color?: string;
};

export type Window = {
  id: string;
  wall: WallSide;
  offset: number;
  width: number;
  height: number;
  sillHeight: number;
};

export type LayoutDoc = {
  version: "1.1.0" | "1.2.0";
  room: Room;
  furniture: FurnitureItem[];
  doors: Door[];
  windows: Window[];
  meta: {
    createdAt: string;
    updatedAt: string;
  };
};

export type SelectedEntity =
  | { kind: "room" }
  | { kind: "furniture" | "door" | "window"; id: string }
  | null;
