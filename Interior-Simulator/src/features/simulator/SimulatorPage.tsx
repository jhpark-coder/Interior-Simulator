import "./SimulatorPage.css";
import { useEffect, useState, type ComponentType } from "react";
import { InspectorPanel } from "./components/InspectorPanel";
import { PalettePanel } from "./components/PalettePanel";
import { StructureCanvas } from "./editor2d/StructureCanvas";
import { ScenarioCanvas } from "./editor2d/ScenarioCanvas";
import { StructureToolPanel } from "./components/structure/StructureToolPanel";
import { StructureInspector } from "./components/structure/StructureInspector";
import { ProjectToolbar } from "./components/project/ProjectToolbar";
import { MemoryCanvas } from "./editor2d/MemoryCanvas";
import { MemoryPanel } from "./components/memory/MemoryPanel";
import { MemoryInspector } from "./components/memory/MemoryInspector";
import { ScenarioMaterialPanel } from "./components/scenario/ScenarioMaterialPanel";
import { PlacementReviewPanel } from "./components/scenario/PlacementReviewPanel";
import { useSimulatorStore } from "./store/useSimulatorStore";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useAutoSave } from "./hooks/useAutoSave";
import { ErrorBoundary } from "../../shared/ui/ErrorBoundary";
import { WorkspaceStepper } from "./components/shell/WorkspaceStepper";
import { StaleTabBanner } from "./components/shell/StaleTabBanner";
import { getWorkspaceTitle } from "./components/shell/workspaceFlow";

function SceneLoading() {
  return <div className="sim-scene-loading">3D 공간을 준비하고 있습니다…</div>;
}

type StructureScene3DProps = {
  memoryMode?: boolean;
  showScenarioMaterials?: boolean;
};

function SceneLoadFailed() {
  return (
    <div className="sim-scene-loading sim-scene-load-failed" role="alert">
      <p>3D 화면을 불러오지 못했습니다.</p>
      <p className="sim-scene-load-failed-hint">
        앱이 새 버전으로 업데이트됐거나 네트워크가 끊겼을 수 있습니다. 작업 내용은 자동
        저장됩니다.
      </p>
      <button type="button" onClick={() => window.location.reload()}>
        새로고침
      </button>
    </div>
  );
}

function DeferredStructureScene3D(props: StructureScene3DProps) {
  const [Scene, setScene] =
    useState<ComponentType<StructureScene3DProps> | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    // 새 버전이 배포되면 예전 파일 이름의 3D 청크가 사라져, 열려 있던 탭에서는 불러오기가
    // 실패한다. 실패를 처리하지 않으면 "준비하고 있습니다"에서 영원히 멈춘다.
    import("./scene3d/StructureScene3D")
      .then((module) => {
        if (active) setScene(() => module.StructureScene3D);
      })
      .catch((error: unknown) => {
        console.error("3D 화면 불러오기 실패", error);
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (Scene) return <Scene {...props} />;
  return loadFailed ? <SceneLoadFailed /> : <SceneLoading />;
}

export function SimulatorPage() {
  const viewMode = useSimulatorStore((state) => state.viewMode);
  const setViewMode = useSimulatorStore((state) => state.setViewMode);
  const workspaceMode = useSimulatorStore((state) => state.workspaceMode);
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  // Enable keyboard shortcuts
  useKeyboardShortcuts();

  // Enable auto-save
  useAutoSave();

  const canvas2d =
    workspaceMode === "scenario" ? (
      <ScenarioCanvas />
    ) : workspaceMode === "memory" ? (
      <MemoryCanvas />
    ) : (
      <StructureCanvas />
    );
  const scene3d = (
    <DeferredStructureScene3D
      memoryMode={workspaceMode === "memory"}
      showScenarioMaterials={workspaceMode !== "structure"}
    />
  );
  const workspaceTitle = getWorkspaceTitle(workspaceMode, viewMode);

  return (
    <div className="sim-root">
      <a className="skip-link" href="#sim-main-canvas">
        작업 영역으로 건너뛰기
      </a>
      <header className="sim-header">
        <div className="sim-brand">
          <span className="sim-brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
              <rect x="2.25" y="2.25" width="13.5" height="13.5" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="M2.25 9.5H10V15.75" stroke="currentColor" strokeWidth="1.8" />
              <path d="M10 9.5H15.75" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2 2" />
            </svg>
          </span>
          <div className="sim-brand-text">
            <p className="sim-kicker">Interior Studio</p>
            <h1 className="sim-title">{workspaceTitle}</h1>
          </div>
        </div>
        <WorkspaceStepper />
        <div className="sim-header-right">
          <div className="sim-header-actions" role="group" aria-label="보기 모드">
            <button
              type="button"
              aria-pressed={viewMode === "2d"}
              className={
                viewMode === "2d" ? "sim-pill" : "sim-pill sim-pill-secondary"
              }
              onClick={() => setViewMode("2d")}
            >
              2D
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "split"}
              className={
                viewMode === "split" ? "sim-pill" : "sim-pill sim-pill-secondary"
              }
              onClick={() => setViewMode("split")}
            >
              Split
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "3d"}
              className={
                viewMode === "3d" ? "sim-pill" : "sim-pill sim-pill-secondary"
              }
              onClick={() => setViewMode("3d")}
            >
              3D
            </button>
          </div>
          <div className="sim-panel-toggles" role="group" aria-label="패널 표시">
            <button
              type="button"
              className={leftPanelOpen ? "sim-icon-btn active" : "sim-icon-btn"}
              aria-label={leftPanelOpen ? "도구 패널 접기" : "도구 패널 펼치기"}
              aria-pressed={leftPanelOpen}
              title={leftPanelOpen ? "도구 패널 접기" : "도구 패널 펼치기"}
              onClick={() => setLeftPanelOpen((open) => !open)}
            >
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <rect x="2" y="3" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M6.5 3V15" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
            {viewMode !== "3d" && (
              <button
                type="button"
                className={rightPanelOpen ? "sim-icon-btn active" : "sim-icon-btn"}
                aria-label={rightPanelOpen ? "속성 패널 접기" : "속성 패널 펼치기"}
                aria-pressed={rightPanelOpen}
                title={rightPanelOpen ? "속성 패널 접기" : "속성 패널 펼치기"}
                onClick={() => setRightPanelOpen((open) => !open)}
              >
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <rect x="2" y="3" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M11.5 3V15" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </header>
      <ProjectToolbar />
      <StaleTabBanner />
      <div
        className="sim-body"
        data-view={viewMode}
        data-left-open={leftPanelOpen}
        data-right-open={viewMode !== "3d" && rightPanelOpen}
      >
        {leftPanelOpen && (
          <aside className="sim-panel sim-left" aria-label="도구 패널">
            {workspaceMode === "scenario" ? (
              <PalettePanel />
            ) : workspaceMode === "memory" ? (
              <MemoryPanel />
            ) : (
              <StructureToolPanel />
            )}
          </aside>
        )}
        <main id="sim-main-canvas" className="sim-canvas" tabIndex={-1}>
          {viewMode === "2d" && canvas2d}
          {viewMode === "3d" && (
            <ErrorBoundary>
              {scene3d}
            </ErrorBoundary>
          )}
          {viewMode === "split" && (
            <div className="sim-split">
              <div className="sim-split-pane">
                {canvas2d}
              </div>
              <div className="sim-split-pane">
                <ErrorBoundary>
                  {scene3d}
                </ErrorBoundary>
              </div>
            </div>
          )}
        </main>
        {viewMode !== "3d" && rightPanelOpen && (
          <aside className="sim-panel sim-right" aria-label="속성 패널">
            {workspaceMode === "scenario" ? (
              <>
                <PlacementReviewPanel />
                <InspectorPanel />
                <ScenarioMaterialPanel />
              </>
            ) : workspaceMode === "memory" ? (
              <MemoryInspector />
            ) : (
              <StructureInspector />
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
