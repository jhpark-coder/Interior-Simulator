import "./PalettePanel.css";
import { useState, useMemo, useEffect } from "react";
import { searchItems, CATEGORY_LABELS } from "../constants";
import type { CustomItemDefinition, FurnitureType, ItemCategory, ItemDefinition } from "../types";
import { useSimulatorStore } from "../store/useSimulatorStore";
import { FURNITURE_CATALOG } from "../constants";
import { getFlowStepTarget } from "./shell/workspaceFlow";
import {
  ROOM_FURNITURE_SETS,
  type RoomFurnitureSetId,
} from "../domain/scenario/roomSets";

const CUSTOM_ITEMS_KEY = "interior-simulator-custom-items";

const categoryOptions: { value: ItemCategory; label: string }[] = [
  { value: "furniture", label: "가구" },
  { value: "appliance", label: "가전제품" },
  { value: "electronics", label: "전자제품" },
  { value: "fixture", label: "설비" },
];

type SpaceFilterId =
  | "all"
  | "living"
  | "bedroom"
  | "kitchen"
  | "study"
  | "dressroom"
  | "appliances"
  | "decor";

const SPACE_FILTERS: { id: SpaceFilterId; label: string; match: (item: ItemDefinition) => boolean }[] = [
  { id: "all", label: "전체", match: () => true },
  {
    id: "living",
    label: "거실",
    match: (item) =>
      item.tags.some((t) => ["거실", "소파", "카우치", "리클라이너", "거실장", "커피테이블", "사이드보드"].includes(t)),
  },
  {
    id: "bedroom",
    label: "침실",
    match: (item) =>
      item.tags.some((t) => ["침실", "침대", "아이방", "협탁", "화장대"].includes(t)),
  },
  {
    id: "kitchen",
    label: "주방·식당",
    match: (item) =>
      item.tags.some((t) => ["주방", "식탁", "아일랜드", "홈바", "팬트리", "렌지대", "홈카페"].includes(t)),
  },
  {
    id: "study",
    label: "서재·취미",
    match: (item) =>
      item.tags.some((t) => ["서재", "홈오피스", "취미", "홈짐", "악기", "책상", "책장"].includes(t)),
  },
  {
    id: "dressroom",
    label: "드레스룸·현관",
    match: (item) =>
      item.tags.some((t) => ["드레스룸", "현관", "신발장", "행거", "수납", "전신거울"].includes(t)),
  },
  {
    id: "appliances",
    label: "가전·설비",
    match: (item) =>
      item.category === "appliance" ||
      item.category === "electronics" ||
      item.category === "fixture" ||
      item.tags.includes("욕실"),
  },
  {
    id: "decor",
    label: "소품·반려동물",
    match: (item) =>
      item.tags.some((t) => ["소품", "조명", "화분", "러그", "반려동물", "파티션", "전신거울"].includes(t)),
  },
];

const CATEGORY_TYPES: Record<ItemCategory, { type: FurnitureType; label: string }[]> = {
  furniture: [
    { type: "bed", label: "침대" },
    { type: "bunk-bed", label: "2층 침대" },
    { type: "desk", label: "책상" },
    { type: "l-desk", label: "ㄱ자 책상" },
    { type: "chair", label: "의자" },
    { type: "bar-stool", label: "바 스툴·벤치" },
    { type: "closet", label: "수납장" },
    { type: "wardrobe-rack", label: "시스템 행거" },
    { type: "display-cabinet", label: "장식장" },
    { type: "bookshelf", label: "책장" },
    { type: "sofa", label: "소파" },
    { type: "sectional-sofa", label: "카우치 소파" },
    { type: "recliner", label: "리클라이너" },
    { type: "table", label: "테이블" },
    { type: "round-table", label: "원형 테이블" },
    { type: "tv-stand", label: "거실장" },
    { type: "coffee-table", label: "커피테이블" },
    { type: "sideboard", label: "사이드보드" },
    { type: "nightstand", label: "협탁" },
    { type: "vanity", label: "화장대" },
    { type: "mirror", label: "전신 거울" },
    { type: "dresser", label: "서랍장" },
    { type: "kitchen-island", label: "아일랜드 식탁" },
    { type: "kitchen-cabinet", label: "주방 수납장" },
    { type: "shoe-cabinet", label: "신발장" },
    { type: "rug", label: "러그" },
    { type: "floor-lamp", label: "스탠드 조명" },
    { type: "plant", label: "화분" },
    { type: "piano", label: "피아노" },
    { type: "treadmill", label: "홈짐 기구" },
    { type: "pet-house", label: "반려동물 가구" },
  ],
  appliance: [
    { type: "refrigerator", label: "냉장고" },
    { type: "kimchi-fridge", label: "김치냉장고·셀러" },
    { type: "washing-machine", label: "세탁기" },
    { type: "dryer", label: "건조기" },
    { type: "styler", label: "의류관리기" },
    { type: "dishwasher", label: "식기세척기" },
    { type: "oven", label: "오븐" },
    { type: "microwave", label: "전자레인지" },
  ],
  electronics: [
    { type: "tv", label: "TV" },
    { type: "air-conditioner", label: "에어컨" },
    { type: "air-purifier", label: "공기청정기" },
    { type: "humidifier", label: "가습기" },
  ],
  fixture: [
    { type: "sink", label: "싱크대" },
    { type: "bathroom-vanity", label: "욕실 세면대" },
    { type: "toilet", label: "변기" },
    { type: "bathtub", label: "욕조" },
    { type: "shower", label: "샤워부스" },
  ],
};

function loadCustomItems(): CustomItemDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ITEMS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function saveCustomItems(items: CustomItemDefinition[]) {
  localStorage.setItem(CUSTOM_ITEMS_KEY, JSON.stringify(items));
}

export function PalettePanel() {
  const [searchQuery, setSearchQuery] = useState("");
  const [spaceFilter, setSpaceFilter] = useState<SpaceFilterId>("all");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [customItems, setCustomItems] = useState<CustomItemDefinition[]>(loadCustomItems);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [roomSetNotice, setRoomSetNotice] = useState<string | null>(null);

  // Custom form state
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<ItemCategory>("furniture");
  const [formType, setFormType] = useState<FurnitureType>("bed");
  const [formWidth, setFormWidth] = useState("");
  const [formDepth, setFormDepth] = useState("");
  const [formHeight, setFormHeight] = useState("");
  const [formInnerWidth, setFormInnerWidth] = useState("");
  const [formInnerDepth, setFormInnerDepth] = useState("");
  const [formInnerHeight, setFormInnerHeight] = useState("");

  const setPendingFurniture = useSimulatorStore((state) => state.setPendingFurniture);
  const applyRoomSet = useSimulatorStore((state) => state.applyRoomSet);
  const viewMode = useSimulatorStore((state) => state.viewMode);
  const setViewMode = useSimulatorStore((state) => state.setViewMode);
  const setWorkspaceMode = useSimulatorStore((state) => state.setWorkspaceMode);
  const setStructureTool = useSimulatorStore((state) => state.setStructureTool);

  // Persist custom items
  useEffect(() => {
    saveCustomItems(customItems);
  }, [customItems]);

  // Search & space filter results
  const allItems = useMemo(() => searchItems(""), []);

  const spaceCounts = useMemo(() => {
    const counts = {} as Record<SpaceFilterId, number>;
    for (const filter of SPACE_FILTERS) {
      counts[filter.id] = allItems.filter(filter.match).length;
    }
    return counts;
  }, [allItems]);

  const searchResults = useMemo(() => {
    const byQuery = searchItems(searchQuery);
    if (spaceFilter === "all") return byQuery;
    const active = SPACE_FILTERS.find((f) => f.id === spaceFilter);
    return active ? byQuery.filter(active.match) : byQuery;
  }, [searchQuery, spaceFilter]);

  // Group by category
  const groupedResults = useMemo(() => {
    const grouped: Record<string, ItemDefinition[]> = {};
    searchResults.forEach((item) => {
      if (!grouped[item.category]) {
        grouped[item.category] = [];
      }
      grouped[item.category].push(item);
    });
    return grouped;
  }, [searchResults]);

  // Favorite items
  const favoriteItems = useMemo(() => {
    return searchItems("").filter((item) => favorites.includes(item.id));
  }, [favorites]);

  const handleSelectItem = (item: ItemDefinition) => {
    setPendingFurniture(item.type, {
      name: item.name,
      width: item.width,
      depth: item.depth,
      height: item.height,
      ...(item.defaultColor ? { color: item.defaultColor } : {}),
    });
  };

  const handleSelectCustomItem = (item: CustomItemDefinition) => {
    setPendingFurniture(item.type, {
      name: item.name,
      category: item.category,
      width: item.width,
      depth: item.depth,
      height: item.height,
    });
  };

  const handleDeleteCustomItem = (id: string) => {
    setCustomItems((prev) => prev.filter((item) => item.id !== id));
  };

  const resetForm = () => {
    setFormName("");
    setFormCategory("furniture");
    setFormType("bed");
    setFormWidth("");
    setFormDepth("");
    setFormHeight("");
    setFormInnerWidth("");
    setFormInnerDepth("");
    setFormInnerHeight("");
  };

  const handleSaveCustomItem = () => {
    const width = Number(formWidth);
    const depth = Number(formDepth);
    const height = Number(formHeight);

    if (!formName.trim() || !width || !depth || !height) return;

    const newItem: CustomItemDefinition = {
      id: `custom_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      name: formName.trim(),
      category: formCategory,
      type: formType,
      width,
      depth,
      height,
    };

    const innerW = Number(formInnerWidth);
    const innerD = Number(formInnerDepth);
    const innerH = Number(formInnerHeight);
    if (innerW > 0) newItem.innerWidth = innerW;
    if (innerD > 0) newItem.innerDepth = innerD;
    if (innerH > 0) newItem.innerHeight = innerH;

    setCustomItems((prev) => [...prev, newItem]);
    resetForm();
    setShowCustomForm(false);
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fav) => fav !== id) : [...prev, id]
    );
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "0.5rem",
    border: "1px solid #ccc",
    borderRadius: "4px",
    fontSize: "13px",
    boxSizing: "border-box",
  };

  const handleApplyRoomSet = (setId: RoomFurnitureSetId, name: string) => {
    const result = applyRoomSet(setId);
    if (result.placedCount === 0) {
      setRoomSetNotice(`${name}를 놓을 빈 공간이 부족합니다.`);
      return;
    }
    const location = result.roomName ? ` (${result.roomName})` : "";
    const skipped = result.skippedCount > 0 ? `, ${result.skippedCount}개 공간 부족` : "";
    setRoomSetNotice(`${name} ${result.placedCount}개 배치 완료${location}${skipped}`);
  };

  return (
    <div className="palette-panel">
      {/* Room Sets Quick Placement */}
      <div className="palette-room-sets">
        <p className="panel-kicker">원클릭 세트</p>
        <h2 className="panel-title">방별 추천 세트</h2>
        <p className="panel-subtitle">방 크기에 맞춰 주요 가구를 한 번에 배치합니다</p>
        <div className="palette-preset-row" style={{ marginTop: "8px" }}>
          {ROOM_FURNITURE_SETS.map((set) => (
            <button
              key={set.id}
              type="button"
              className="palette-preset-chip"
              title={set.description}
              onClick={() => handleApplyRoomSet(set.id, set.name)}
            >
              + {set.name}
            </button>
          ))}
        </div>
        {roomSetNotice && (
          <p className="panel-subtitle" role="status" style={{ marginTop: "6px" }}>
            {roomSetNotice}
          </p>
        )}
      </div>

      <hr style={{ border: "none", borderTop: "1px solid #e0e0e0", margin: "0.25rem 0 0.5rem" }} />

      {/* My Furniture Section - Always at top */}
      <div>
        <p className="panel-kicker">나의 가구</p>
        <h2 className="panel-title">나의 가구들</h2>
        <p className="panel-subtitle">직접 추가한 커스텀 가구</p>
      </div>

      {customItems.length > 0 && (
        <div style={{ marginBottom: "1rem", maxHeight: "200px", overflowY: "auto" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {customItems.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "0.5rem",
                  border: "1px solid #d0c4f7",
                  borderRadius: "4px",
                  background: "#f5f0ff",
                }}
              >
                <button
                  onClick={() => handleSelectCustomItem(item)}
                  style={{
                    flex: 1,
                    textAlign: "left",
                    padding: "0.25rem 0.5rem",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "13px",
                  }}
                >
                  <div style={{ fontWeight: 500 }}>{item.name}</div>
                  <div style={{ fontSize: "11px", color: "#666" }}>
                    {CATEGORY_LABELS[item.category] || item.category} &gt; {FURNITURE_CATALOG[item.type]?.label || item.type} | {item.width}x{item.depth}x{item.height}mm
                  </div>
                </button>
                <button
                  onClick={() => handleDeleteCustomItem(item.id)}
                  style={{
                    padding: "0.25rem 0.5rem",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "14px",
                    color: "#999",
                  }}
                  title="삭제"
                >
                  X
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={() => setShowCustomForm((v) => !v)}
        style={{
          width: "100%",
          padding: "0.6rem",
          background: showCustomForm ? "#e0e0e0" : "#7c5cbf",
          color: showCustomForm ? "#333" : "white",
          border: "none",
          borderRadius: "4px",
          cursor: "pointer",
          fontWeight: 500,
          fontSize: "13px",
          marginBottom: "1rem",
        }}
      >
        {showCustomForm ? "접기" : "+ 수동 추가"}
      </button>

      {showCustomForm && (
        <div
          style={{
            padding: "0.75rem",
            border: "1px solid #d0c4f7",
            borderRadius: "6px",
            background: "#faf8ff",
            marginBottom: "1.5rem",
          }}
        >
          {/* Name */}
          <div style={{ marginBottom: "0.5rem" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 500, marginBottom: "0.25rem" }}>
              이름 *
            </label>
            <input
              type="text"
              placeholder="예: 내 책상"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Category */}
          <div style={{ marginBottom: "0.5rem" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 500, marginBottom: "0.25rem" }}>
              카테고리
            </label>
            <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
              {categoryOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => {
                    setFormCategory(opt.value);
                    setFormType(CATEGORY_TYPES[opt.value][0].type);
                  }}
                  style={{
                    padding: "0.35rem 0.5rem",
                    border: "1px solid #ccc",
                    borderRadius: "4px",
                    background: formCategory === opt.value ? "#7c5cbf" : "white",
                    color: formCategory === opt.value ? "white" : "#333",
                    cursor: "pointer",
                    fontSize: "12px",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sub-type */}
          <div style={{ marginBottom: "0.5rem" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 500, marginBottom: "0.25rem" }}>
              세부 종류
            </label>
            <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
              {CATEGORY_TYPES[formCategory].map((opt) => (
                <button
                  key={opt.type}
                  onClick={() => setFormType(opt.type)}
                  style={{
                    padding: "0.35rem 0.5rem",
                    border: "1px solid #ccc",
                    borderRadius: "4px",
                    background: formType === opt.type ? "#5a9e6f" : "white",
                    color: formType === opt.type ? "white" : "#333",
                    cursor: "pointer",
                    fontSize: "12px",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Outer dimensions */}
          <div style={{ marginBottom: "0.5rem" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 500, marginBottom: "0.25rem" }}>
              외부 크기 (mm) *
            </label>
            <div style={{ display: "flex", gap: "0.25rem" }}>
              <input
                type="number"
                placeholder="가로(W)"
                value={formWidth}
                onChange={(e) => setFormWidth(e.target.value)}
                style={{ ...inputStyle, width: "33%" }}
                min={1}
              />
              <input
                type="number"
                placeholder="세로(D)"
                value={formDepth}
                onChange={(e) => setFormDepth(e.target.value)}
                style={{ ...inputStyle, width: "33%" }}
                min={1}
              />
              <input
                type="number"
                placeholder="높이(H)"
                value={formHeight}
                onChange={(e) => setFormHeight(e.target.value)}
                style={{ ...inputStyle, width: "33%" }}
                min={1}
              />
            </div>
          </div>

          {/* Inner dimensions */}
          <div style={{ marginBottom: "0.75rem" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 500, marginBottom: "0.25rem", color: "#888" }}>
              내부 크기 (mm) - 선택사항
            </label>
            <div style={{ display: "flex", gap: "0.25rem" }}>
              <input
                type="number"
                placeholder="가로"
                value={formInnerWidth}
                onChange={(e) => setFormInnerWidth(e.target.value)}
                style={{ ...inputStyle, width: "33%" }}
                min={1}
              />
              <input
                type="number"
                placeholder="세로"
                value={formInnerDepth}
                onChange={(e) => setFormInnerDepth(e.target.value)}
                style={{ ...inputStyle, width: "33%" }}
                min={1}
              />
              <input
                type="number"
                placeholder="높이"
                value={formInnerHeight}
                onChange={(e) => setFormInnerHeight(e.target.value)}
                style={{ ...inputStyle, width: "33%" }}
                min={1}
              />
            </div>
          </div>

          {/* Save button */}
          <button
            onClick={handleSaveCustomItem}
            disabled={!formName.trim() || !Number(formWidth) || !Number(formDepth) || !Number(formHeight)}
            style={{
              width: "100%",
              padding: "0.6rem",
              background:
                formName.trim() && Number(formWidth) && Number(formDepth) && Number(formHeight)
                  ? "#7c5cbf"
                  : "#ccc",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor:
                formName.trim() && Number(formWidth) && Number(formDepth) && Number(formHeight)
                  ? "pointer"
                  : "not-allowed",
              fontWeight: 500,
              fontSize: "13px",
            }}
          >
            저장
          </button>
        </div>
      )}

      {/* Divider */}
      <hr style={{ border: "none", borderTop: "1px solid #e0e0e0", margin: "0.5rem 0 1rem" }} />

      {/* Header */}
      <div>
        <p className="panel-kicker">팔레트</p>
        <h2 className="panel-title">아이템 검색</h2>
        <p className="panel-subtitle">검색하여 배치할 아이템을 찾으세요</p>
      </div>

      {/* Search Box */}
      <div style={{ marginBottom: "0.6rem" }}>
        <input
          type="text"
          placeholder="소파, 냉장고, TV 등..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: "100%",
            padding: "0.75rem",
            border: "1px solid #ccc",
            borderRadius: "4px",
            fontSize: "14px",
          }}
        />
      </div>

      {/* Space / Category Filter Tabs */}
      <div
        className="palette-filter-tabs"
        role="group"
        aria-label="공간별 가구 분류"
        style={{ marginBottom: "0.75rem" }}
      >
        {SPACE_FILTERS.map((filter) => {
          const isActive = spaceFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              className={`palette-filter-tab${isActive ? " is-active" : ""}`}
              aria-pressed={isActive}
              onClick={() => setSpaceFilter(filter.id)}
            >
              <span>{filter.label}</span>
              <span className="palette-filter-count">{spaceCounts[filter.id]}</span>
            </button>
          );
        })}
      </div>

      {/* Favorites Section */}
      {favoriteItems.length > 0 && (
        <>
          <div style={{ marginBottom: "0.5rem" }}>
            <p className="panel-kicker">즐겨찾기</p>
          </div>
          <div style={{ marginBottom: "1.5rem", maxHeight: "200px", overflowY: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {favoriteItems.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "0.5rem",
                    border: "1px solid #e0e0e0",
                    borderRadius: "4px",
                    background: "#f9f9f9",
                  }}
                >
                  <button
                    onClick={() => handleSelectItem(item)}
                    style={{
                      flex: 1,
                      textAlign: "left",
                      padding: "0.25rem 0.5rem",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "13px",
                    }}
                  >
                    <div className="palette-item-label">
                      {item.defaultColor && (
                        <span
                          className="palette-color-swatch"
                          style={{ backgroundColor: item.defaultColor }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{item.label}</span>
                    </div>
                    <div style={{ fontSize: "11px", color: "#666" }}>
                      {item.width}×{item.depth}×{item.height}mm
                    </div>
                  </button>
                  <button
                    onClick={() => toggleFavorite(item.id)}
                    style={{
                      padding: "0.25rem 0.5rem",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "16px",
                    }}
                  >
                    ⭐
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Search Results */}
      {searchQuery && (
        <div style={{ marginBottom: "0.5rem" }}>
          <p className="panel-kicker">
            검색 결과 ({searchResults.length}개)
          </p>
        </div>
      )}

      <div style={{ maxHeight: "400px", overflowY: "auto" }}>
        {Object.entries(groupedResults).map(([category, items]) => (
          <div key={category} style={{ marginBottom: "1.5rem" }}>
            <h3 style={{ fontSize: "13px", fontWeight: 600, marginBottom: "0.5rem", color: "#666" }}>
              {CATEGORY_LABELS[category] || category}
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "0.5rem",
                    border: "1px solid #e0e0e0",
                    borderRadius: "4px",
                    background: "white",
                  }}
                >
                  <button
                    onClick={() => handleSelectItem(item)}
                    style={{
                      flex: 1,
                      textAlign: "left",
                      padding: "0.25rem 0.5rem",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "13px",
                    }}
                  >
                    <div className="palette-item-label">
                      {item.defaultColor && (
                        <span
                          className="palette-color-swatch"
                          style={{ backgroundColor: item.defaultColor }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{item.label}</span>
                    </div>
                    <div style={{ fontSize: "11px", color: "#666" }}>
                      {item.width}×{item.depth}×{item.height}mm
                    </div>
                  </button>
                  <button
                    onClick={() => toggleFavorite(item.id)}
                    style={{
                      padding: "0.25rem 0.5rem",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "16px",
                    }}
                  >
                    {favorites.includes(item.id) ? "⭐" : "☆"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Openings Section */}
      <div style={{ marginTop: "2rem" }}>
        <p className="panel-kicker">개구부</p>
        <h2 className="panel-title">문 & 창문</h2>
        <p className="panel-subtitle">
          문과 창문은 1단계 집 구조에서 벽 위에 추가하고 종류·열리는 쪽을 고칩니다.
        </p>
        <button
          onClick={() => {
            const target = getFlowStepTarget("structure", viewMode);
            setWorkspaceMode(target.workspaceMode);
            setViewMode(target.viewMode);
            setStructureTool("door");
          }}
        >
          집 구조에서 문·창문 편집
        </button>
      </div>
    </div>
  );
}
