import { RoundedBox } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import type { FurnitureItem, FurnitureType } from "../types";
import { DEFAULT_FURNITURE_COLOR } from "../constants";
import { useSimulatorStore } from "../store/useSimulatorStore";
import { PaintedMaterial } from "./materials";
import { BedMesh } from "./meshes/BedMesh";
import { BookshelfMesh } from "./meshes/BookshelfMesh";
import { ChairMesh } from "./meshes/ChairMesh";
import { DeskMesh, MonitorStandMesh, MonitorArmPoleMesh, MonitorArmClampMesh } from "./meshes/DeskMesh";
import { ClosetMesh, DisplayCabinetMesh } from "./meshes/ClosetMesh";
import { SofaMesh } from "./meshes/SofaMesh";
import { TableMesh } from "./meshes/TableMesh";
import {
  RefrigeratorMesh,
  LaundryApplianceMesh,
  FrontDoorApplianceMesh,
  TVMesh,
  AirConditionerMesh,
  AirPurifierMesh,
} from "./meshes/ApplianceMesh";
import { SinkMesh, ToiletMesh, BathtubMesh, ShowerBoothMesh } from "./meshes/FixtureMesh";
import {
  CoffeeTableMesh,
  DresserMesh,
  FloorLampMesh,
  KitchenIslandMesh,
  PlantMesh,
  RugMesh,
  TvStandMesh,
  VanityMesh,
} from "./meshes/InteriorDecorMesh";
import {
  BarStoolMesh,
  BathroomVanityMesh,
  BunkBedMesh,
  KimchiFridgeMesh,
  KitchenCabinetMesh,
  LDeskMesh,
  MirrorMesh,
  PetHouseMesh,
  PianoMesh,
  ReclinerMesh,
  RoundTableMesh,
  SectionalSofaMesh,
  SideboardMesh,
  StylerMesh,
  TreadmillMesh,
  WardrobeRackMesh,
} from "./meshes/ExpandedFurnitureMesh";

type FurnitureMeshProps = {
  item: FurnitureItem;
  nightMode?: boolean;
};

const DEFAULT_DISPLAY_COLORS: Partial<Record<FurnitureType, string>> = {
  bed: "#b89472",
  desk: "#aa7f5b",
  bookshelf: "#9f7754",
  chair: "#7c878f",
  sofa: "#9d8f82",
  table: "#a67c58",
  closet: "#efe8df",
  "display-cabinet": "#8f755d",
  refrigerator: "#f4f2ed",
  "washing-machine": "#f4f3ef",
  dryer: "#e8e3dc",
  dishwasher: "#ece8e2",
  oven: "#d9d6d1",
  microwave: "#d7d3ce",
  tv: "#24282d",
  "air-conditioner": "#f0ede6",
  "air-purifier": "#ece8e1",
  humidifier: "#f4f0ea",
  sink: "#8f6c52",
  toilet: "#f7f4ef",
  bathtub: "#f5f2eb",
  shower: "#d7e3ea",
  "tv-stand": "#a6805c",
  "coffee-table": "#b48c66",
  nightstand: "#b89472",
  vanity: "#c29b75",
  dresser: "#ad8866",
  "kitchen-island": "#8e735b",
  "shoe-cabinet": "#e6dfd5",
  rug: "#dfd7ca",
  "floor-lamp": "#f7efe0",
  plant: "#c26946",
  "sectional-sofa": "#9c9186",
  recliner: "#8e7f72",
  "bunk-bed": "#b89472",
  "wardrobe-rack": "#b08b68",
  mirror: "#b58f69",
  sideboard: "#a67e59",
  "bar-stool": "#a8815c",
  "round-table": "#b48c66",
  "l-desk": "#a57c58",
  "kitchen-cabinet": "#eee8df",
  "kimchi-fridge": "#e8e5df",
  styler: "#e5e3de",
  "bathroom-vanity": "#c2a17e",
  piano: "#2a2b2e",
  treadmill: "#464a50",
  "pet-house": "#c5a078",
};

function getDisplayColor(item: FurnitureItem): string {
  if (item.color && item.color !== DEFAULT_FURNITURE_COLOR) return item.color;
  return DEFAULT_DISPLAY_COLORS[item.type] ?? DEFAULT_FURNITURE_COLOR;
}

function ItemGroup({
  item,
  yOffset = 0,
  isSelected = false,
  onSelect,
  nightMode = false,
  children,
}: {
  item: FurnitureItem;
  yOffset?: number;
  isSelected?: boolean;
  onSelect?: () => void;
  nightMode?: boolean;
  children: React.ReactNode;
}) {
  const rotationY = -(item.rotation * Math.PI) / 180;
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6 || !onSelect) return;
    event.stopPropagation();
    onSelect();
  };
  return (
    <group
      position={[item.x + item.width / 2, yOffset, item.y + item.depth / 2]}
      rotation={[0, rotationY, 0]}
      onClick={handleClick}
    >
      {children}
      {isSelected && (
        <mesh position={[0, 10, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[
              Math.max(item.width, item.depth) * 0.56,
              Math.max(item.width, item.depth) * 0.62,
              32,
            ]}
          />
          <meshBasicMaterial color="#c2592c" transparent opacity={0.85} />
        </mesh>
      )}
      {nightMode && item.type === "floor-lamp" && (
        <pointLight
          position={[0, item.height - 160, 0]}
          color="#ffd394"
          intensity={2.4}
          distance={5500}
          decay={1.4}
        />
      )}
    </group>
  );
}

export function FurnitureMesh({ item, nightMode = false }: FurnitureMeshProps) {
  const color = getDisplayColor(item);
  const furniture = useSimulatorStore((s) => s.furniture);
  const selectedEntity = useSimulatorStore((s) => s.selectedEntity);
  const selectEntity = useSimulatorStore((s) => s.selectEntity);
  const isSelected = selectedEntity?.kind === "furniture" && selectedEntity.id === item.id;
  const handleSelect = () => selectEntity({ kind: "furniture", id: item.id });

  const parent = item.parentId ? furniture.find((f) => f.id === item.parentId) : null;
  const yOffset = parent ? parent.height : 0;

  if (item.type === "closet" || item.type === "display-cabinet") {
    const Comp = item.type === "closet" ? ClosetMesh : DisplayCabinetMesh;
    return (
      <ItemGroup item={item} isSelected={isSelected} onSelect={handleSelect} nightMode={nightMode}>
        <Comp item={item} color={color} />
      </ItemGroup>
    );
  }

  if (item.type === "monitor-arm" || item.type === "monitor-stand") {
    const Mesh =
      item.type === "monitor-stand"
        ? MonitorStandMesh
        : item.name.includes("기둥")
          ? MonitorArmPoleMesh
          : MonitorArmClampMesh;
    return (
      <ItemGroup item={item} yOffset={yOffset} isSelected={isSelected} onSelect={handleSelect} nightMode={nightMode}>
        <Mesh item={item} color={color} />
      </ItemGroup>
    );
  }

  const dims = { width: item.width, depth: item.depth, height: item.height, color };

  const renderByType = () => {
    switch (item.type) {
      case "bed": return <BedMesh {...dims} />;
      case "bookshelf": return <BookshelfMesh {...dims} />;
      case "chair": return <ChairMesh {...dims} />;
      case "desk": return <DeskMesh {...dims} />;
      case "sofa": return <SofaMesh {...dims} />;
      case "table": return <TableMesh {...dims} />;
      case "refrigerator": return <RefrigeratorMesh {...dims} color="#f4f2ed" />;
      case "washing-machine": return <LaundryApplianceMesh {...dims} color="#f5f4f1" />;
      case "dryer": return <LaundryApplianceMesh {...dims} color="#ebe7e1" isDryer />;
      case "dishwasher": return <FrontDoorApplianceMesh {...dims} color="#e8e4de" kind="dishwasher" />;
      case "oven": return <FrontDoorApplianceMesh {...dims} color="#e8e4de" kind="oven" />;
      case "microwave": return <FrontDoorApplianceMesh {...dims} color="#d3d1ce" kind="microwave" />;
      case "tv": return <TVMesh {...dims} />;
      case "air-conditioner": return <AirConditionerMesh {...dims} color="#f1eee7" />;
      case "air-purifier": return <AirPurifierMesh {...dims} color="#ece8e1" />;
      case "humidifier": return <AirPurifierMesh {...dims} color="#f4f0ea" />;
      case "sink": return <SinkMesh {...dims} />;
      case "toilet": return <ToiletMesh {...dims} />;
      case "bathtub": return <BathtubMesh {...dims} />;
      case "shower": return <ShowerBoothMesh {...dims} />;
      case "tv-stand": return <TvStandMesh {...dims} />;
      case "coffee-table": return <CoffeeTableMesh {...dims} />;
      case "nightstand": return <DresserMesh {...dims} />;
      case "vanity": return <VanityMesh {...dims} />;
      case "dresser": return <DresserMesh {...dims} />;
      case "kitchen-island": return <KitchenIslandMesh {...dims} />;
      case "shoe-cabinet": return <DresserMesh {...dims} />;
      case "rug": return <RugMesh {...dims} />;
      case "floor-lamp": return <FloorLampMesh {...dims} />;
      case "plant": return <PlantMesh {...dims} />;
      case "sectional-sofa": return <SectionalSofaMesh {...dims} />;
      case "recliner": return <ReclinerMesh {...dims} />;
      case "bunk-bed": return <BunkBedMesh {...dims} />;
      case "wardrobe-rack": return <WardrobeRackMesh {...dims} />;
      case "mirror": return <MirrorMesh {...dims} />;
      case "sideboard": return <SideboardMesh {...dims} />;
      case "bar-stool": return <BarStoolMesh {...dims} />;
      case "round-table": return <RoundTableMesh {...dims} />;
      case "l-desk": return <LDeskMesh {...dims} />;
      case "kitchen-cabinet": return <KitchenCabinetMesh {...dims} />;
      case "kimchi-fridge": return <KimchiFridgeMesh {...dims} />;
      case "styler": return <StylerMesh {...dims} />;
      case "bathroom-vanity": return <BathroomVanityMesh {...dims} />;
      case "piano": return <PianoMesh {...dims} />;
      case "treadmill": return <TreadmillMesh {...dims} />;
      case "pet-house": return <PetHouseMesh {...dims} />;
      default:
        return (
          <RoundedBox
            position={[0, item.height / 2, 0]}
            args={[item.width, item.height, item.depth]}
            radius={Math.max(Math.min(item.width, item.depth) * 0.04, 10)}
            smoothness={4}
            castShadow
            receiveShadow
          >
            <PaintedMaterial color={color} />
          </RoundedBox>
        );
    }
  };

  return (
    <ItemGroup item={item} isSelected={isSelected} onSelect={handleSelect} nightMode={nightMode}>
      {renderByType()}
    </ItemGroup>
  );
}
