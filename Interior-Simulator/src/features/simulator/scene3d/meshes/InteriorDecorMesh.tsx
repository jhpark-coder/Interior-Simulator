import { RoundedBox } from "@react-three/drei";
import { PaintedMaterial, WoodMaterial } from "../materials";

type MeshDims = {
  width: number;
  depth: number;
  height: number;
  color: string;
};

export function TvStandMesh({ width, depth, height, color }: MeshDims) {
  const legH = Math.min(110, height * 0.24);
  const bodyH = height - legH;
  return (
    <>
      <RoundedBox
        args={[width, bodyH, depth]}
        position={[0, legH + bodyH / 2, 0]}
        radius={16}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, legH + bodyH * 0.52, depth / 2 + 2]}>
        <boxGeometry args={[width * 0.92, bodyH * 0.72, 6]} />
        <PaintedMaterial color="#d8cec2" />
      </mesh>
      {[
        [-width / 2 + 90, -depth / 2 + 70],
        [width / 2 - 90, -depth / 2 + 70],
        [-width / 2 + 90, depth / 2 - 70],
        [width / 2 - 90, depth / 2 - 70],
      ].map(([x, z], idx) => (
        <mesh key={`tv-leg-${idx}`} position={[x, legH / 2, z]} castShadow>
          <cylinderGeometry args={[18, 14, legH, 10]} />
          <PaintedMaterial color="#3c352f" />
        </mesh>
      ))}
    </>
  );
}

export function CoffeeTableMesh({ width, depth, height, color }: MeshDims) {
  const topT = 36;
  const shelfY = height * 0.34;
  return (
    <>
      <RoundedBox
        args={[width, topT, depth]}
        position={[0, height - topT / 2, 0]}
        radius={18}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <RoundedBox
        args={[width * 0.82, 22, depth * 0.76]}
        position={[0, shelfY, 0]}
        radius={8}
        smoothness={3}
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      {[
        [-width / 2 + 80, -depth / 2 + 70],
        [width / 2 - 80, -depth / 2 + 70],
        [-width / 2 + 80, depth / 2 - 70],
        [width / 2 - 80, depth / 2 - 70],
      ].map(([x, z], idx) => (
        <mesh key={`ct-leg-${idx}`} position={[x, (height - topT) / 2, z]} castShadow>
          <cylinderGeometry args={[18, 14, height - topT, 10]} />
          <WoodMaterial color={color} />
        </mesh>
      ))}
    </>
  );
}

export function DresserMesh({ width, depth, height, color }: MeshDims) {
  const rows = height > 900 ? 4 : height > 650 ? 3 : 2;
  const drawerH = (height - 90) / rows;
  return (
    <>
      <RoundedBox
        args={[width, height - 40, depth]}
        position={[0, (height - 40) / 2 + 40, 0]}
        radius={12}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      {Array.from({ length: rows }).map((_, idx) => {
        const y = 60 + drawerH * idx + drawerH / 2;
        return (
          <group key={`drawer-${idx}`}>
            <mesh position={[0, y, depth / 2 + 3]}>
              <boxGeometry args={[width - 36, drawerH - 16, 8]} />
              <PaintedMaterial color="#efe8df" />
            </mesh>
            <mesh position={[0, y, depth / 2 + 12]}>
              <boxGeometry args={[Math.min(120, width * 0.24), 12, 12]} />
              <PaintedMaterial color="#8c6d4e" />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

export function VanityMesh({ width, depth, height, color }: MeshDims) {
  const deskH = Math.min(760, height * 0.58);
  const mirrorR = Math.min(width * 0.28, (height - deskH) * 0.44);
  return (
    <>
      <RoundedBox
        args={[width, 130, depth]}
        position={[0, deskH - 65, 0]}
        radius={14}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      {[
        [-width / 2 + 55, -depth / 2 + 55],
        [width / 2 - 55, -depth / 2 + 55],
        [-width / 2 + 55, depth / 2 - 55],
        [width / 2 - 55, depth / 2 - 55],
      ].map(([x, z], idx) => (
        <mesh key={`vanity-leg-${idx}`} position={[x, (deskH - 130) / 2, z]} castShadow>
          <cylinderGeometry args={[18, 14, deskH - 130, 10]} />
          <WoodMaterial color={color} />
        </mesh>
      ))}
      <mesh
        position={[0, deskH + mirrorR + 24, -depth / 2 + 55]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
      >
        <cylinderGeometry args={[mirrorR + 14, mirrorR + 14, 18, 28]} />
        <PaintedMaterial color="#c29b75" />
      </mesh>
      <mesh
        position={[0, deskH + mirrorR + 24, -depth / 2 + 65]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <cylinderGeometry args={[mirrorR, mirrorR, 8, 28]} />
        <meshStandardMaterial color="#dce6ed" metalness={0.65} roughness={0.12} />
      </mesh>
    </>
  );
}

export function KitchenIslandMesh({ width, depth, height, color }: MeshDims) {
  const topT = 48;
  return (
    <>
      <RoundedBox
        args={[width, topT, depth]}
        position={[0, height - topT / 2, 0]}
        radius={12}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color="#f5f2ed" />
      </RoundedBox>
      <RoundedBox
        args={[width - 60, height - topT, depth - 100]}
        position={[0, (height - topT) / 2, -20]}
        radius={10}
        smoothness={3}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
    </>
  );
}

export function RugMesh({ width, depth, height, color }: MeshDims) {
  const h = Math.max(12, Math.min(28, height));
  return (
    <RoundedBox
      args={[width, h, depth]}
      position={[0, h / 2, 0]}
      radius={6}
      smoothness={3}
      receiveShadow
    >
      <PaintedMaterial color={color} />
    </RoundedBox>
  );
}

export function FloorLampMesh({ width, height, color }: MeshDims) {
  const baseR = Math.min(width * 0.4, 170);
  const shadeH = Math.min(320, height * 0.22);
  const poleH = height - shadeH * 0.7;
  return (
    <>
      <mesh position={[0, 18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[baseR, baseR * 1.05, 36, 20]} />
        <PaintedMaterial color="#3c3732" />
      </mesh>
      <mesh position={[0, poleH / 2 + 18, 0]} castShadow>
        <cylinderGeometry args={[14, 16, poleH, 12]} />
        <PaintedMaterial color="#4a443e" />
      </mesh>
      <mesh position={[0, height - shadeH / 2, 0]} castShadow>
        <cylinderGeometry args={[baseR * 0.72, baseR * 1.15, shadeH, 20]} />
        <meshStandardMaterial
          color={color}
          emissive="#ffdfa8"
          emissiveIntensity={0.35}
          roughness={0.75}
        />
      </mesh>
    </>
  );
}

export function PlantMesh({ width, height, color }: MeshDims) {
  const potR = Math.min(width * 0.34, 150);
  const potH = Math.min(340, height * 0.28);
  const crownBase = potH + (height - potH) * 0.35;
  return (
    <>
      <mesh position={[0, potH / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[potR, potR * 0.78, potH, 18]} />
        <PaintedMaterial color={color} />
      </mesh>
      <mesh position={[0, potH + (height - potH) * 0.25, 0]} castShadow>
        <cylinderGeometry args={[18, 24, (height - potH) * 0.55, 10]} />
        <WoodMaterial color="#6d523d" />
      </mesh>
      <mesh position={[0, crownBase + 160, 0]} castShadow>
        <dodecahedronGeometry args={[potR * 1.35, 1]} />
        <PaintedMaterial color="#4d7c55" />
      </mesh>
      <mesh position={[potR * 0.45, crownBase + 290, potR * 0.2]} castShadow>
        <dodecahedronGeometry args={[potR * 0.95, 1]} />
        <PaintedMaterial color="#5e9065" />
      </mesh>
      <mesh position={[-potR * 0.4, crownBase + 240, -potR * 0.25]} castShadow>
        <dodecahedronGeometry args={[potR * 0.85, 1]} />
        <PaintedMaterial color="#3f6b47" />
      </mesh>
    </>
  );
}
