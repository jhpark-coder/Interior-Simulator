import { RoundedBox } from "@react-three/drei";
import { PaintedMaterial, WoodMaterial } from "../materials";

type MeshDims = {
  width: number;
  depth: number;
  height: number;
  color: string;
};

/** ㄱ자 카우치 소파 */
export function SectionalSofaMesh({ width, depth, height, color }: MeshDims) {
  const seatH = Math.min(430, height * 0.5);
  const backT = Math.min(200, depth * 0.16);
  const mainD = depth * 0.54;
  const chaiseW = width * 0.36;
  return (
    <>
      {/* Main bench */}
      <RoundedBox
        args={[width, seatH, mainD]}
        position={[0, seatH / 2, -depth / 2 + mainD / 2]}
        radius={28}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      {/* Chaise extension on right */}
      <RoundedBox
        args={[chaiseW, seatH, depth - mainD + 40]}
        position={[width / 2 - chaiseW / 2, seatH / 2, depth / 2 - (depth - mainD) / 2]}
        radius={28}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      {/* Backrest */}
      <RoundedBox
        args={[width, height - seatH + 90, backT]}
        position={[0, seatH + (height - seatH) / 2 - 40, -depth / 2 + backT / 2]}
        radius={24}
        smoothness={4}
        castShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      {/* Left armrest */}
      <RoundedBox
        args={[150, height * 0.68, mainD]}
        position={[-width / 2 + 75, (height * 0.68) / 2, -depth / 2 + mainD / 2]}
        radius={20}
        smoothness={4}
        castShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
    </>
  );
}

/** 1인 리클라이너 / 오토만 / 빈백 */
export function ReclinerMesh({ width, depth, height, color }: MeshDims) {
  const isLow = height < 520;
  if (isLow) {
    return (
      <>
        <RoundedBox
          args={[width, height - 80, depth]}
          position={[0, (height - 80) / 2 + 80, 0]}
          radius={36}
          smoothness={4}
          castShadow
          receiveShadow
        >
          <PaintedMaterial color={color} />
        </RoundedBox>
        {[
          [-width / 2 + 80, -depth / 2 + 80],
          [width / 2 - 80, -depth / 2 + 80],
          [-width / 2 + 80, depth / 2 - 80],
          [width / 2 - 80, depth / 2 - 80],
        ].map(([x, z], i) => (
          <mesh key={`ot-${i}`} position={[x, 40, z]} castShadow>
            <cylinderGeometry args={[18, 14, 80, 10]} />
            <WoodMaterial color="#5c4636" />
          </mesh>
        ))}
      </>
    );
  }
  const seatH = Math.min(440, height * 0.45);
  return (
    <>
      <RoundedBox
        args={[width * 0.9, seatH, depth * 0.88]}
        position={[0, seatH / 2, 20]}
        radius={36}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      <RoundedBox
        args={[width * 0.82, height - seatH + 80, 220]}
        position={[0, seatH + (height - seatH) / 2 - 30, -depth / 2 + 130]}
        radius={36}
        smoothness={4}
        castShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      <RoundedBox
        args={[140, height * 0.62, depth * 0.8]}
        position={[-width / 2 + 70, (height * 0.62) / 2, 0]}
        radius={26}
        smoothness={4}
        castShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      <RoundedBox
        args={[140, height * 0.62, depth * 0.8]}
        position={[width / 2 - 70, (height * 0.62) / 2, 0]}
        radius={26}
        smoothness={4}
        castShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
    </>
  );
}

/** 2층 침대 / 아기 침대 */
export function BunkBedMesh({ width, depth, height, color }: MeshDims) {
  const isBunk = height > 1250;
  const post = 55;
  return (
    <>
      {/* 4 corner posts */}
      {[
        [-width / 2 + post / 2, -depth / 2 + post / 2],
        [width / 2 - post / 2, -depth / 2 + post / 2],
        [-width / 2 + post / 2, depth / 2 - post / 2],
        [width / 2 - post / 2, depth / 2 - post / 2],
      ].map(([x, z], i) => (
        <mesh key={`post-${i}`} position={[x, height / 2, z]} castShadow>
          <boxGeometry args={[post, height, post]} />
          <WoodMaterial color={color} />
        </mesh>
      ))}
      {/* Lower mattress */}
      <RoundedBox
        args={[width - 80, 200, depth - 80]}
        position={[0, 320, 0]}
        radius={20}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color="#f2ece2" />
      </RoundedBox>
      {isBunk ? (
        <>
          {/* Upper mattress */}
          <RoundedBox
            args={[width - 80, 200, depth - 80]}
            position={[0, height - 340, 0]}
            radius={20}
            smoothness={4}
            castShadow
            receiveShadow
          >
            <PaintedMaterial color="#e8e1d5" />
          </RoundedBox>
          {/* Safety rail */}
          <mesh position={[width / 2 - 25, height - 150, 0]} castShadow>
            <boxGeometry args={[30, 140, depth - 100]} />
            <WoodMaterial color={color} />
          </mesh>
        </>
      ) : (
        /* Crib rails */
        <>
          <mesh position={[width / 2 - 20, height * 0.65, 0]} castShadow>
            <boxGeometry args={[28, height * 0.5, depth - 80]} />
            <WoodMaterial color={color} />
          </mesh>
          <mesh position={[-width / 2 + 20, height * 0.65, 0]} castShadow>
            <boxGeometry args={[28, height * 0.5, depth - 80]} />
            <WoodMaterial color={color} />
          </mesh>
        </>
      )}
    </>
  );
}

/** 시스템 행거 / 옷걸이 */
export function WardrobeRackMesh({ width, depth, height, color }: MeshDims) {
  const isStand = width < 600;
  if (isStand) {
    return (
      <>
        <mesh position={[0, 25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[width * 0.42, width * 0.45, 50, 18]} />
          <WoodMaterial color={color} />
        </mesh>
        <mesh position={[0, height / 2, 0]} castShadow>
          <cylinderGeometry args={[24, 28, height - 40, 12]} />
          <WoodMaterial color={color} />
        </mesh>
        <mesh position={[0, height - 220, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
          <cylinderGeometry args={[12, 12, width * 0.72, 10]} />
          <WoodMaterial color={color} />
        </mesh>
      </>
    );
  }
  return (
    <>
      {/* Side vertical frames */}
      <mesh position={[-width / 2 + 25, height / 2, 0]} castShadow>
        <boxGeometry args={[36, height, depth - 40]} />
        <PaintedMaterial color="#3c3732" />
      </mesh>
      <mesh position={[width / 2 - 25, height / 2, 0]} castShadow>
        <boxGeometry args={[36, height, depth - 40]} />
        <PaintedMaterial color="#3c3732" />
      </mesh>
      {/* Top & bottom shelves */}
      <mesh position={[0, height - 110, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 40, 32, depth - 30]} />
        <WoodMaterial color={color} />
      </mesh>
      <mesh position={[0, 140, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 40, 32, depth - 30]} />
        <WoodMaterial color={color} />
      </mesh>
      {/* Hanging bar */}
      <mesh position={[0, height - 290, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[16, 16, width - 80, 12]} />
        <PaintedMaterial color="#b0a9a0" />
      </mesh>
    </>
  );
}

/** 아치형·와이드 전신 거울 */
export function MirrorMesh({ width, depth, height, color }: MeshDims) {
  return (
    <>
      <RoundedBox
        args={[width, height, 42]}
        position={[0, height / 2, -depth / 4]}
        radius={22}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, height / 2, -depth / 4 + 25]}>
        <boxGeometry args={[width - 56, height - 70, 8]} />
        <meshStandardMaterial color="#dce6ed" metalness={0.7} roughness={0.12} />
      </mesh>
      {/* Rear stand strut */}
      <mesh position={[0, height * 0.36, depth / 4]} rotation={[-0.25, 0, 0]} castShadow>
        <boxGeometry args={[46, height * 0.72, 24]} />
        <WoodMaterial color={color} />
      </mesh>
    </>
  );
}

/** 사이드보드 / 콘솔 / 와인 진열장 / 파티션 */
export function SideboardMesh({ width, depth, height, color }: MeshDims) {
  const isPartition = height > 1400;
  if (isPartition) {
    const panels = 3;
    const pw = width / panels - 14;
    return (
      <>
        {Array.from({ length: panels }).map((_, i) => {
          const x = -width / 2 + (i + 0.5) * (width / panels);
          return (
            <RoundedBox
              key={`part-${i}`}
              args={[pw, height, Math.min(48, depth)]}
              position={[x, height / 2, (i % 2 === 0 ? -1 : 1) * 45]}
              radius={8}
              smoothness={3}
              castShadow
              receiveShadow
            >
              <WoodMaterial color={color} />
            </RoundedBox>
          );
        })}
      </>
    );
  }
  const legH = Math.min(180, height * 0.22);
  const bodyH = height - legH;
  return (
    <>
      <RoundedBox
        args={[width, bodyH, depth]}
        position={[0, legH + bodyH / 2, 0]}
        radius={12}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, legH + bodyH / 2, depth / 2 + 3]}>
        <boxGeometry args={[width * 0.92, bodyH * 0.84, 8]} />
        <PaintedMaterial color="#ece5db" />
      </mesh>
      {[
        [-width / 2 + 70, -depth / 2 + 60],
        [width / 2 - 70, -depth / 2 + 60],
        [-width / 2 + 70, depth / 2 - 60],
        [width / 2 - 70, depth / 2 - 60],
      ].map(([x, z], i) => (
        <mesh key={`sb-leg-${i}`} position={[x, legH / 2, z]} castShadow>
          <cylinderGeometry args={[18, 14, legH, 10]} />
          <PaintedMaterial color="#3c352f" />
        </mesh>
      ))}
    </>
  );
}

/** 바 스툴 / 식탁 벤치 / 현관 벤치 */
export function BarStoolMesh({ width, depth, height, color }: MeshDims) {
  const topT = 44;
  return (
    <>
      <RoundedBox
        args={[width, topT, depth]}
        position={[0, height - topT / 2, 0]}
        radius={16}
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
      ].map(([x, z], i) => (
        <mesh key={`st-leg-${i}`} position={[x, (height - topT) / 2, z]} castShadow>
          <cylinderGeometry args={[16, 13, height - topT, 10]} />
          <PaintedMaterial color="#423b35" />
        </mesh>
      ))}
    </>
  );
}

/** 원형 카페 테이블 / 원형 식탁 / 사이드 테이블 */
export function RoundTableMesh({ width, height, color }: MeshDims) {
  const radius = width / 2;
  const topT = 38;
  return (
    <>
      <mesh position={[0, height - topT / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, topT, 32]} />
        <WoodMaterial color={color} />
      </mesh>
      <mesh position={[0, (height - topT) / 2, 0]} castShadow>
        <cylinderGeometry args={[42, 48, height - topT, 16]} />
        <PaintedMaterial color="#423b35" />
      </mesh>
      <mesh position={[0, 18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 0.48, radius * 0.52, 36, 24]} />
        <PaintedMaterial color="#423b35" />
      </mesh>
    </>
  );
}

/** ㄱ자 코너 책상 */
export function LDeskMesh({ width, depth, height, color }: MeshDims) {
  const topT = 38;
  const mainD = Math.min(680, depth * 0.56);
  const sideW = Math.min(640, width * 0.42);
  return (
    <>
      <RoundedBox
        args={[width, topT, mainD]}
        position={[0, height - topT / 2, -depth / 2 + mainD / 2]}
        radius={10}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <RoundedBox
        args={[sideW, topT, depth - mainD + 30]}
        position={[width / 2 - sideW / 2, height - topT / 2, depth / 2 - (depth - mainD) / 2]}
        radius={10}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      {[
        [-width / 2 + 50, -depth / 2 + 50],
        [-width / 2 + 50, -depth / 2 + mainD - 50],
        [width / 2 - 50, -depth / 2 + 50],
        [width / 2 - 50, depth / 2 - 50],
        [width / 2 - sideW + 50, depth / 2 - 50],
      ].map(([x, z], i) => (
        <mesh key={`ld-leg-${i}`} position={[x, (height - topT) / 2, z]} castShadow>
          <boxGeometry args={[42, height - topT, 42]} />
          <PaintedMaterial color="#3c3732" />
        </mesh>
      ))}
    </>
  );
}

/** 주방 팬트리 / 렌지대 / 홈카페 트롤리 */
export function KitchenCabinetMesh({ width, depth, height, color }: MeshDims) {
  return (
    <>
      <RoundedBox
        args={[width, height, depth]}
        position={[0, height / 2, 0]}
        radius={10}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, height * 0.62, depth / 2 + 4]}>
        <boxGeometry args={[width - 60, height * 0.24, 12]} />
        <WoodMaterial color="#b38a62" />
      </mesh>
      <mesh position={[0, height * 0.26, depth / 2 + 4]}>
        <boxGeometry args={[width - 60, height * 0.36, 12]} />
        <PaintedMaterial color="#eae3d8" />
      </mesh>
    </>
  );
}

/** 김치냉장고 / 와인셀러 / 정수기 */
export function KimchiFridgeMesh({ width, depth, height, color }: MeshDims) {
  return (
    <>
      <RoundedBox
        args={[width, height, depth]}
        position={[0, height / 2, 0]}
        radius={16}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, height * 0.68, depth / 2 + 4]}>
        <boxGeometry args={[width - 36, height * 0.44, 8]} />
        <PaintedMaterial color="#dcd8d2" />
      </mesh>
      <mesh position={[0, height * 0.24, depth / 2 + 4]}>
        <boxGeometry args={[width - 36, height * 0.36, 8]} />
        <PaintedMaterial color="#d2cec7" />
      </mesh>
    </>
  );
}

/** 의류관리기(스타일러) / 로봇청소기 / 스탠드 에어컨 */
export function StylerMesh({ width, depth, height, color }: MeshDims) {
  return (
    <>
      <RoundedBox
        args={[width, height, depth]}
        position={[0, height / 2, 0]}
        radius={20}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, height * 0.56, depth / 2 + 4]}>
        <boxGeometry args={[width * 0.78, height * 0.72, 6]} />
        <meshStandardMaterial color="#cfd7dc" metalness={0.45} roughness={0.22} />
      </mesh>
    </>
  );
}

/** 욕실 세면대 하부장 / 세탁 바구니장 */
export function BathroomVanityMesh({ width, depth, height, color }: MeshDims) {
  const topH = 70;
  return (
    <>
      <RoundedBox
        args={[width, height - topH, depth - 20]}
        position={[0, (height - topH) / 2, 0]}
        radius={10}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <RoundedBox
        args={[width + 16, topH, depth]}
        position={[0, height - topH / 2, 0]}
        radius={12}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color="#f5f3ef" />
      </RoundedBox>
    </>
  );
}

/** 디지털·업라이트 피아노 */
export function PianoMesh({ width, depth, height, color }: MeshDims) {
  const keyH = Math.min(720, height * 0.72);
  return (
    <>
      <RoundedBox
        args={[width, height, depth * 0.65]}
        position={[0, height / 2, -depth * 0.16]}
        radius={12}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      {/* Keyboard shelf */}
      <RoundedBox
        args={[width - 40, 95, depth * 0.5]}
        position={[0, keyH, depth * 0.22]}
        radius={8}
        smoothness={3}
        castShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      {/* White keys */}
      <mesh position={[0, keyH + 52, depth * 0.25]}>
        <boxGeometry args={[width - 110, 18, depth * 0.34]} />
        <PaintedMaterial color="#f7f5f0" />
      </mesh>
    </>
  );
}

/** 러닝머신 / 실내 사이클 */
export function TreadmillMesh({ width, depth, height, color }: MeshDims) {
  return (
    <>
      {/* Deck */}
      <RoundedBox
        args={[width, 130, depth]}
        position={[0, 65, 0]}
        radius={16}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <PaintedMaterial color={color} />
      </RoundedBox>
      {/* Running belt */}
      <mesh position={[0, 134, 60]}>
        <boxGeometry args={[width * 0.72, 12, depth * 0.78]} />
        <PaintedMaterial color="#2a2d31" />
      </mesh>
      {/* Upright posts & console */}
      <mesh position={[-width / 2 + 55, height * 0.5, -depth / 2 + 120]} castShadow>
        <boxGeometry args={[55, height * 0.85, 55]} />
        <PaintedMaterial color={color} />
      </mesh>
      <mesh position={[width / 2 - 55, height * 0.5, -depth / 2 + 120]} castShadow>
        <boxGeometry args={[55, height * 0.85, 55]} />
        <PaintedMaterial color={color} />
      </mesh>
      <RoundedBox
        args={[width * 0.86, 120, 260]}
        position={[0, height - 110, -depth / 2 + 170]}
        radius={16}
        smoothness={4}
        castShadow
      >
        <PaintedMaterial color="#2f343a" />
      </RoundedBox>
    </>
  );
}

/** 캣타워 / 반려동물 하우스 */
export function PetHouseMesh({ width, depth, height, color }: MeshDims) {
  const isTower = height > 800;
  if (!isTower) {
    return (
      <>
        <RoundedBox
          args={[width, height * 0.45, depth]}
          position={[0, height * 0.225, 0]}
          radius={48}
          smoothness={4}
          castShadow
          receiveShadow
        >
          <PaintedMaterial color={color} />
        </RoundedBox>
        <RoundedBox
          args={[width * 0.78, height * 0.35, depth * 0.76]}
          position={[0, height * 0.32, 0]}
          radius={36}
          smoothness={4}
        >
          <PaintedMaterial color="#f2eadf" />
        </RoundedBox>
      </>
    );
  }
  return (
    <>
      <RoundedBox
        args={[width, 40, depth]}
        position={[0, 20, 0]}
        radius={12}
        smoothness={3}
        castShadow
        receiveShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, height * 0.5, 0]} castShadow>
        <cylinderGeometry args={[52, 52, height - 80, 14]} />
        <WoodMaterial color="#d4bc94" />
      </mesh>
      <RoundedBox
        args={[width * 0.76, 36, depth * 0.76]}
        position={[-width * 0.12, height * 0.42, 0]}
        radius={12}
        smoothness={3}
        castShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <RoundedBox
        args={[width * 0.72, 36, depth * 0.72]}
        position={[width * 0.1, height * 0.72, 0]}
        radius={12}
        smoothness={3}
        castShadow
      >
        <WoodMaterial color={color} />
      </RoundedBox>
      <mesh position={[0, height - 45, 0]} castShadow>
        <cylinderGeometry args={[width * 0.38, width * 0.36, 70, 20]} />
        <PaintedMaterial color="#ece4d8" />
      </mesh>
    </>
  );
}
