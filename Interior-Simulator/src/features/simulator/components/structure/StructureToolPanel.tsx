import { useRef, useState } from "react";
import {
  createApartment114StructureFixture,
  createApartment59StructureFixture,
  createApartment84StructureFixture,
  createApartment84TowerStructureFixture,
  createLShapedStructureFixture,
  createStudio24StructureFixture,
  createThreeRoomStructureFixture,
  createTwoRoom46StructureFixture,
} from "../../domain/structure";
import type { FloorPlanMimeType } from "../../domain/import";
import { useSimulatorStore } from "../../store/useSimulatorStore";
import type { StructureTool } from "../../store/slices/workspaceSlice";
import {
  deleteProjectAsset,
  saveProjectAsset,
} from "../../store/persistence/projectDb";
import { renderPdfFloorPlanPage } from "../../floorplan/pdf";
import {
  analyzeFloorPlanImage,
  rawResultToCandidates,
  recognizeFloorPlanLabels,
} from "../../floorplan/detectionClient";
import { StructureToolIcon } from "./StructureToolIcons";
import "./StructureWorkspace.css";

const TOOLS: Array<{ id: StructureTool; label: string }> = [
  { id: "select", label: "선택" },
  { id: "pan", label: "이동" },
  { id: "wall", label: "벽" },
  { id: "door", label: "문" },
  { id: "window", label: "창문" },
  { id: "passage", label: "통로" },
  { id: "calibrate", label: "축척" },
];

function loadImage(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("이미지를 읽을 수 없습니다."));
    image.src = objectUrl;
  });
}

export function StructureToolPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [useOcr, setUseOcr] = useState(false);
  const [detectionProgress, setDetectionProgress] = useState("");
  const tool = useSimulatorStore((state) => state.structureTool);
  const setTool = useSimulatorStore((state) => state.setStructureTool);
  const sources = useSimulatorStore((state) => state.floorPlanSources);
  const activeSourceId = useSimulatorStore(
    (state) => state.activeFloorPlanSourceId
  );
  const objectUrls = useSimulatorStore((state) => state.floorPlanObjectUrls);
  const addSource = useSimulatorStore((state) => state.addFloorPlanSource);
  const updateSource = useSimulatorStore(
    (state) => state.updateFloorPlanSource
  );
  const removeSource = useSimulatorStore(
    (state) => state.removeFloorPlanSource
  );
  const setActiveSource = useSimulatorStore(
    (state) => state.setActiveFloorPlanSource
  );
  const clearCalibration = useSimulatorStore(
    (state) => state.clearCalibration
  );
  const clearStructure = useSimulatorStore((state) => state.clearStructure);
  const wallCount = useSimulatorStore((state) => state.structure.walls.length);
  const openingCount = useSimulatorStore((state) => state.structure.openings.length);
  const setStructure = useSimulatorStore((state) => state.setStructure);
  const projectId = useSimulatorStore((state) => state.projectId);
  const registerAsset = useSimulatorStore(
    (state) => state.registerProjectAsset
  );
  const unregisterAsset = useSimulatorStore(
    (state) => state.unregisterProjectAsset
  );
  const detectionStatus = useSimulatorStore(
    (state) => state.detectionStatus
  );
  const beginDetection = useSimulatorStore(
    (state) => state.beginDetection
  );
  const setDetectionResult = useSimulatorStore(
    (state) => state.setDetectionResult
  );
  const failDetection = useSimulatorStore(
    (state) => state.failDetection
  );

  const activeSource =
    sources.find((source) => source.id === activeSourceId) ?? null;

  const handleFile = async (file: File) => {
    if (
      file.type !== "image/jpeg" &&
      file.type !== "image/png" &&
      file.type !== "application/pdf"
    ) {
      window.alert("JPG, PNG 또는 PDF 평면도만 불러올 수 있습니다.");
      return;
    }

    // 렌더링·저장을 기다리는 동안 다른 프로젝트로 바뀌면, 결과를 새 프로젝트에 붙이지 않고 버린다.
    const startedProjectId = projectId;
    const stillSameProject = () =>
      useSimulatorStore.getState().projectId === startedProjectId;
    const savedAssetIds: string[] = [];
    const discardSavedAssets = async () => {
      await Promise.all(
        savedAssetIds.map((id) => deleteProjectAsset(startedProjectId, id).catch(() => undefined))
      );
    };

    if (file.type === "application/pdf") {
      try {
        // 렌더링이 성공한 뒤에만 저장·등록한다. 먼저 저장하면 손상된 PDF가 고아 파일로 남는다.
        let rendered = await renderPdfFloorPlanPage(file, 1);
        if (rendered.pageCount > 1) {
          const entered = window.prompt(
            `PDF가 ${rendered.pageCount}페이지입니다. 평면도가 있는 페이지 번호를 입력하세요.`,
            "1"
          );
          const requestedPage = Number(entered);
          if (entered && Number.isFinite(requestedPage)) {
            rendered = await renderPdfFloorPlanPage(file, requestedPage);
          }
        }
        if (!stillSameProject()) return;

        const originalAssetId = `floorplan-pdf-${Date.now()}-${file.size}`;
        const renderedAssetId = `floorplan-page-${Date.now()}-${rendered.pageNumber}`;
        await saveProjectAsset(startedProjectId, originalAssetId, file);
        savedAssetIds.push(originalAssetId);
        await saveProjectAsset(startedProjectId, renderedAssetId, rendered.blob);
        savedAssetIds.push(renderedAssetId);
        if (!stillSameProject()) {
          await discardSavedAssets();
          return;
        }

        registerAsset({
          id: originalAssetId,
          kind: "floorplan",
          fileName: file.name,
          mimeType: file.type,
          size: file.size,
          createdAt: new Date().toISOString(),
        });
        registerAsset({
          id: renderedAssetId,
          kind: "floorplan",
          fileName: `${file.name}-${rendered.pageNumber}.png`,
          mimeType: "image/png",
          size: rendered.blob.size,
          createdAt: new Date().toISOString(),
        });
        const objectUrl = URL.createObjectURL(rendered.blob);
        addSource({
          fileName: file.name,
          mimeType: file.type,
          assetId: renderedAssetId,
          originalAssetId,
          pageNumber: rendered.pageNumber,
          widthPx: rendered.widthPx,
          heightPx: rendered.heightPx,
          objectUrl,
        });
      } catch (error) {
        await discardSavedAssets();
        window.alert(
          error instanceof Error ? error.message : "PDF 평면도를 불러오지 못했습니다."
        );
      }
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const image = await loadImage(objectUrl);
      if (!stillSameProject()) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      const assetId = `floorplan-${Date.now()}-${file.size}`;
      await saveProjectAsset(startedProjectId, assetId, file);
      savedAssetIds.push(assetId);
      if (!stillSameProject()) {
        URL.revokeObjectURL(objectUrl);
        await discardSavedAssets();
        return;
      }
      registerAsset({
        id: assetId,
        kind: "floorplan",
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        createdAt: new Date().toISOString(),
      });
      addSource({
        fileName: file.name,
        mimeType: file.type as FloorPlanMimeType,
        assetId,
        widthPx: image.naturalWidth,
        heightPx: image.naturalHeight,
        objectUrl,
      });
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      await discardSavedAssets();
      window.alert(error instanceof Error ? error.message : "평면도를 불러오지 못했습니다.");
    }
  };

  const handleDetection = async () => {
    if (!activeSource) return;
    const objectUrl = objectUrls[activeSource.assetId];
    if (!objectUrl) {
      failDetection("분석할 평면도 원본을 불러오지 못했습니다.");
      return;
    }
    // OCR은 수십 초 걸린다. 그동안 다른 프로젝트·평면도로 바뀌면 끝난 결과를 버린다.
    // 그러지 않으면 이전 평면도의 벽 후보가 새 프로젝트에 뜬다.
    const startedProjectId = projectId;
    const startedSourceId = activeSource.id;
    const stillSameTarget = () => {
      const current = useSimulatorStore.getState();
      return (
        current.projectId === startedProjectId &&
        current.activeFloorPlanSourceId === startedSourceId
      );
    };
    beginDetection();
    setDetectionProgress("벽 선분을 찾는 중");
    try {
      let result = await analyzeFloorPlanImage(
        objectUrl,
        { threshold: activeSource.adjustments.threshold },
        activeSource.crop
      );
      if (useOcr) {
        setDetectionProgress("OCR 언어 모델 준비 중");
        const labels = await recognizeFloorPlanLabels(
          objectUrl,
          (progress, status) =>
            setDetectionProgress(
              `${status} ${Math.round(progress * 100)}%`
            ),
          activeSource.crop
        );
        result = { ...result, labels };
      }
      if (!stillSameTarget()) {
        setDetectionProgress("");
        // 프로젝트가 바뀌었으면 새 프로젝트가 인식 상태를 이미 초기화했다.
        // 같은 프로젝트에서 평면도만 바뀌었으면 "진행 중"에 멈추지 않게 알린다.
        if (useSimulatorStore.getState().projectId === startedProjectId) {
          failDetection("인식 중에 평면도가 바뀌어 결과를 버렸습니다. 다시 실행해 주세요.");
        }
        return;
      }
      const candidates = rawResultToCandidates(result, activeSource);
      setDetectionResult(candidates, {
        sourceId: activeSource.id,
        elapsedMs: result.elapsedMs,
        threshold: result.threshold,
        estimatedSkewDegrees: result.estimatedSkewDegrees,
        wallCandidateCount: result.lines.length,
        openingCandidateCount: result.openings.length,
        labelCandidateCount: result.labels.length,
        calibrated: activeSource.transform.scaleMmPerPixel !== null,
      });
      setDetectionProgress("");
    } catch (error) {
      setDetectionProgress("");
      if (!stillSameTarget()) return;
      failDetection(
        error instanceof Error
          ? error.message
          : "평면도 자동 인식에 실패했습니다."
      );
    }
  };

  return (
    <div className="structure-tool-panel">
      <div>
        <p className="panel-kicker">Floor plan workspace</p>
        <h2 className="panel-title">집 구조 만들기</h2>
        <p className="panel-subtitle">
          평면도를 불러와 축척을 맞추고 벽·문·창문을 그립니다.
        </p>
      </div>

      <section className="structure-section">
        <div className="structure-section-heading">
          <strong>① 평면도 불러오기</strong>
          <button className="structure-link-button" onClick={() => inputRef.current?.click()}>
            불러오기
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
            event.target.value = "";
          }}
        />

        {sources.length === 0 ? (
          <button
            className="floorplan-empty"
            onClick={() => inputRef.current?.click()}
          >
            JPG·PNG 평면도를 여기에 추가하세요
          </button>
        ) : (
          <select
            className="structure-select"
            value={activeSourceId ?? ""}
            onChange={(event) => setActiveSource(event.target.value)}
          >
            {sources.map((source) => (
              <option key={source.id} value={source.id}>
                {source.fileName}
              </option>
            ))}
          </select>
        )}

        {activeSource && (
          <div className="structure-control-stack">
            <label>
              투명도 {Math.round(activeSource.opacity * 100)}%
              <input
                type="range"
                min="0.05"
                max="1"
                step="0.05"
                value={activeSource.opacity}
                onChange={(event) =>
                  updateSource(activeSource.id, {
                    opacity: Number(event.target.value),
                  })
                }
              />
            </label>
            <label>
              밝기 {Math.round(activeSource.adjustments.brightness * 100)}
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={activeSource.adjustments.brightness}
                onChange={(event) =>
                  updateSource(activeSource.id, {
                    adjustments: {
                      ...activeSource.adjustments,
                      brightness: Number(event.target.value),
                    },
                  })
                }
              />
            </label>
            <label>
              대비 {Math.round(activeSource.adjustments.contrast * 100)}
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={activeSource.adjustments.contrast}
                onChange={(event) =>
                  updateSource(activeSource.id, {
                    adjustments: {
                      ...activeSource.adjustments,
                      contrast: Number(event.target.value),
                    },
                  })
                }
              />
            </label>
            <div className="structure-inline-actions">
              <label className="floorplan-checkbox">
                <input
                  type="checkbox"
                  checked={activeSource.adjustments.grayscale}
                  onChange={(event) =>
                    updateSource(activeSource.id, {
                      adjustments: {
                        ...activeSource.adjustments,
                        grayscale: event.target.checked,
                      },
                    })
                  }
                />
                흑백
              </label>
              <button
                onClick={() =>
                  updateSource(activeSource.id, {
                    adjustments: {
                      ...activeSource.adjustments,
                      brightness: 0,
                      contrast: 0,
                      grayscale: false,
                    },
                  })
                }
              >
                보정 초기화
              </button>
            </div>
            <p className="floorplan-adjust-note">
              밝기·대비·흑백은 화면 표시용입니다. 자동 인식은 보정 전 이미지를 씁니다.
            </p>
            <div className="floorplan-crop-state" aria-live="polite">
              {activeSource.crop
                ? `자르기: ${activeSource.crop.width}×${activeSource.crop.height}px 영역 사용`
                : "자르기: 이미지 전체 사용"}
            </div>
            <div className="structure-inline-actions">
              <button
                className={tool === "crop" ? "active" : undefined}
                aria-pressed={tool === "crop"}
                disabled={!activeSource.visible}
                onClick={() => setTool(tool === "crop" ? "select" : "crop")}
              >
                {tool === "crop" ? "자르기 취소" : "영역 자르기"}
              </button>
              <button
                disabled={!activeSource.crop}
                onClick={() => updateSource(activeSource.id, { crop: undefined })}
              >
                자르기 해제
              </button>
            </div>
            <p className="floorplan-adjust-note">
              자르기는 원본을 지우지 않고 보이는 영역만 정합니다. 표제란·범례를 빼 두면 자동
              인식도 이 영역만 분석합니다.
            </p>
            <label>
              회전
              <input
                type="number"
                value={activeSource.transform.rotation}
                onChange={(event) =>
                  updateSource(activeSource.id, {
                    transform: {
                      ...activeSource.transform,
                      rotation: Number(event.target.value),
                    },
                  })
                }
              />
            </label>
            <div className="structure-inline-actions">
              <button
                onClick={() =>
                  updateSource(activeSource.id, {
                    visible: !activeSource.visible,
                  })
                }
              >
                {activeSource.visible ? "숨기기" : "보이기"}
              </button>
              <button
                onClick={() =>
                  updateSource(activeSource.id, {
                    locked: !activeSource.locked,
                  })
                }
              >
                {activeSource.locked ? "잠금 해제" : "잠금"}
              </button>
            </div>
            <button
              className="structure-danger"
              onClick={() => {
                const objectUrl = objectUrls[activeSource.assetId];
                if (objectUrl) URL.revokeObjectURL(objectUrl);
                void deleteProjectAsset(projectId, activeSource.assetId);
                unregisterAsset(activeSource.assetId);
                if (activeSource.originalAssetId) {
                  void deleteProjectAsset(
                    projectId,
                    activeSource.originalAssetId
                  );
                  unregisterAsset(activeSource.originalAssetId);
                }
                removeSource(activeSource.id);
              }}
            >
              평면도 제거
            </button>
          </div>
        )}
      </section>

      {activeSource && (
        <section className="structure-section">
          <strong>② 축척 맞추기</strong>
          <div className="structure-control-stack">
            <div className="floorplan-scale-state">
              {activeSource.transform.scaleMmPerPixel
                ? `축척: ${activeSource.transform.scaleMmPerPixel.toFixed(3)} mm/px`
                : "축척 미설정 — 평면도의 치수선 양 끝을 찍고 실제 길이를 입력하세요."}
            </div>
            <div className="structure-inline-actions">
              <button onClick={() => setTool("calibrate")}>축척 다시 측정</button>
              <button onClick={() => clearCalibration(activeSource.id)}>
                축척 초기화
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="structure-section">
        <strong>③ 벽·문·창문 그리기</strong>
        <div className="structure-tool-grid" aria-label="구조 편집 도구">
          {TOOLS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={tool === item.id ? "structure-tool active" : "structure-tool"}
              onClick={() => setTool(item.id)}
              title={item.label}
            >
              <span className="structure-tool-icon">
                <StructureToolIcon tool={item.id} />
              </span>
              {item.label}
            </button>
          ))}
        </div>
        <div className="structure-inline-actions">
          <button
            type="button"
            onClick={() => {
              // 그린 벽이 있으면 한 번 묻는다. 지운 뒤에도 실행 취소로 되돌릴 수 있다.
              // 이미 비어 있으면 지우지 않아 실행 취소 기록이 헛돌지 않는다.
              if (wallCount > 0) {
                const confirmed = window.confirm(
                  `그린 벽 ${wallCount}개${
                    openingCount > 0 ? `와 문·창문·통로 ${openingCount}개` : ""
                  }를 모두 지우고 빈 구조에서 시작할까요?\n` +
                    "실행 취소(Ctrl/Cmd + Z)로 되돌릴 수 있습니다."
                );
                if (!confirmed) return;
                clearStructure();
              }
              setTool("wall");
            }}
          >
            빈 구조에서 시작
          </button>
        </div>
      </section>

      {activeSource && (
        <details className="structure-section structure-details">
          <summary>자동 인식 (실험 기능)</summary>
          <div className="detection-launch">
            <label>
              인식 임계값
              <input
                type="number"
                min={0}
                max={255}
                placeholder="자동"
                value={activeSource.adjustments.threshold ?? ""}
                onChange={(event) =>
                  updateSource(activeSource.id, {
                    adjustments: {
                      ...activeSource.adjustments,
                      threshold:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    },
                  })
                }
              />
            </label>
            <label className="detection-checkbox">
              <input
                type="checkbox"
                checked={useOcr}
                onChange={(event) => setUseOcr(event.target.checked)}
              />
              방 이름·치수 OCR 후보도 찾기
            </label>
            {useOcr && (
              <p>
                OCR은 브라우저에서 처리합니다. 최초 실행 시 한국어 언어
                데이터가 인터넷에서 내려받아지지만 평면도 이미지는
                전송하지 않습니다.
              </p>
            )}
            <button
              className="detection-run"
              disabled={detectionStatus === "analyzing"}
              onClick={() => void handleDetection()}
            >
              {detectionStatus === "analyzing"
                ? detectionProgress || "평면도 분석 중…"
                : "벽·문·텍스트 후보 분석"}
            </button>
          </div>
        </details>
      )}

      <details className="structure-section structure-details">
        <summary>샘플 구조</summary>
        <div className="structure-control-stack">
          <button type="button" onClick={() => setStructure(createStudio24StructureFixture())}>
            원룸·오피스텔 24㎡ (7평) 불러오기
          </button>
          <button type="button" onClick={() => setStructure(createTwoRoom46StructureFixture())}>
            투룸 신혼집 46㎡ (14평) 불러오기
          </button>
          <button type="button" onClick={() => setStructure(createApartment59StructureFixture())}>
            59㎡ (25평) 3Bay 아파트 불러오기
          </button>
          <button type="button" onClick={() => setStructure(createApartment84StructureFixture())}>
            84㎡ 방 3개 아파트 샘플 불러오기
          </button>
          <button type="button" onClick={() => setStructure(createApartment84TowerStructureFixture())}>
            84㎡ (34평) 타워형 아파트 불러오기
          </button>
          <button type="button" onClick={() => setStructure(createApartment114StructureFixture())}>
            114㎡ (43평) 4Bay 대형 아파트 불러오기
          </button>
          <button type="button" onClick={() => setStructure(createLShapedStructureFixture())}>
            L자형 샘플 불러오기
          </button>
          <button
            type="button"
            onClick={() => setStructure(createThreeRoomStructureFixture())}
          >
            방 3개 샘플 불러오기
          </button>
        </div>
      </details>
    </div>
  );
}
