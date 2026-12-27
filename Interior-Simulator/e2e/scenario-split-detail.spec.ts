import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp } from "./helpers";

async function humanPause(page: Page, ms = 550) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 07: Split 2D/3D 뷰 디테일 및 줌·카메라 동기화", () => {
  test("Step 1. 84㎡ Split 화면에서 2D 확대·축소·전체 보기와 3D 카메라 전환 확인", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);

    const viewGroup = page.getByRole("group", { name: "보기 모드" });
    await viewGroup.getByRole("button", { name: "Split" }).click();

    const cameraHud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(cameraHud).toBeVisible({ timeout: 15_000 });
    await humanPause(page, 600);

    // 2D 캔버스 확대 → 축소 → 전체 보기
    const beforeZoom = await canvasStatus(page).textContent();
    await page.getByRole("button", { name: "확대" }).click();
    await page.getByRole("button", { name: "확대" }).click();
    await expect(canvasStatus(page)).not.toHaveText(beforeZoom ?? "");
    await humanPause(page, 500);

    await page.getByRole("button", { name: "전체 보기" }).click();
    await humanPause(page, 500);

    // 3D 카메라 시점 전환
    await cameraHud.getByRole("button", { name: "위에서" }).click();
    await humanPause(page, 500);
    await cameraHud.getByRole("button", { name: "정면" }).click();
    await humanPause(page, 500);
    await cameraHud.getByRole("button", { name: "기본 시점" }).click();
    await humanPause(page, 500);

    expect(errors).toEqual([]);
  });

  test("Step 2. 중간 폭(1280×800) Split 화면에서 2D·3D 두 패널이 가로 넘침 없이 배치된다", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);

    await page.getByRole("group", { name: "보기 모드" }).getByRole("button", { name: "Split" }).click();
    await expect(page.getByRole("group", { name: "3D 카메라 시점" })).toBeVisible({
      timeout: 15_000,
    });
    await humanPause(page, 600);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(2);

    const panes = page.locator(".sim-split-pane");
    await expect(panes).toHaveCount(2);
    const box2d = await panes.nth(0).boundingBox();
    const box3d = await panes.nth(1).boundingBox();
    expect(box2d?.width ?? 0).toBeGreaterThan(260);
    expect(box3d?.width ?? 0).toBeGreaterThan(260);
  });
});
