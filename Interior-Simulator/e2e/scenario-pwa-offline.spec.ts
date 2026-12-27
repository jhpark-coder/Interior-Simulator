import { expect, test } from "@playwright/test";
import { canvasStatus, loadSample, openApp } from "./helpers";

test.describe("시나리오 08: PWA 앱 매니페스트·아이콘 및 오프라인 캐시 동작", () => {
  test("Step 1. Web App Manifest·아이콘 응답 및 Service Worker 등록 확인", async ({
    page,
    request,
  }) => {
    await openApp(page);

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.ok()).toBe(true);
    const manifest = (await manifestRes.json()) as {
      short_name: string;
      display: string;
      theme_color: string;
      icons: Array<{ src: string }>;
    };
    expect(manifest.short_name).toBe("Interior Studio");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#c2592c");
    expect(manifest.icons.length).toBeGreaterThan(0);

    const iconRes = await request.get("/icon.svg");
    expect(iconRes.ok()).toBe(true);

    // production 빌드(vite preview)에서 Service Worker가 활성화된다.
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swReady).toBe(true);
  });

  test("Step 2. 오프라인 전환 후에도 앱이 캐시로 열리고 84㎡ 구조 불러오기가 동작한다", async ({
    page,
    context,
  }) => {
    await openApp(page);

    // Service Worker가 활성화되고 앱 자산을 모두 캐시할 수 있도록 networkidle까지 기다린다.
    await page.evaluate(async () => {
      if ("serviceWorker" in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByRole("navigation", { name: "작업 단계" })).toBeVisible();

    // HTML과 핵심 JS/CSS 청크가 Cache Storage에 모두 기록될 때까지 기다린 뒤 오프라인으로 전환한다.
    await expect
      .poll(async () =>
        page.evaluate(async () => {
          const cache = await caches.open("interior-simulator-v1");
          const keys = await cache.keys();
          const jsCount = keys.filter((req) => /\.js(\?|$)/.test(req.url)).length;
          return jsCount >= 3;
        })
      )
      .toBe(true);

    // 오프라인 전환 후 새로고침해도 캐시된 앱이 정상 실행된다.
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByRole("navigation", { name: "작업 단계" })).toBeVisible();
      await loadSample(page, /84㎡ 방 3개 아파트/);
      await expect(canvasStatus(page)).toContainText("방 10개");
    } finally {
      await context.setOffline(false);
    }
  });
});
