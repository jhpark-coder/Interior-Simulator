import { expect, test, type Page } from "@playwright/test";
import {
  canvasStatus,
  createFloorPlanPng,
  floorPlanClicker,
  openApp,
  startEmptyStructure,
  structureTool,
} from "./helpers";

async function humanPause(page: Page, ms = 500) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 02: 평면도 불러오기·보정·축척·벽 추적", () => {
  test("Step 1. 평면도 PNG 업로드 및 밝기·대비·흑백 보정", async ({ page }) => {
    await openApp(page);
    await startEmptyStructure(page);
    const png = await createFloorPlanPng(page);
    await page.locator('.structure-tool-panel input[type="file"]').setInputFiles({
      name: "my-apartment.png",
      mimeType: "image/png",
      buffer: png,
    });
    await expect(page.getByText("축척 미설정")).toBeVisible();
    await humanPause(page, 600);

    await page.getByLabel("흑백").check();
    await humanPause(page, 500);
    await page.getByRole("button", { name: "보정 초기화" }).click();
    await expect(page.getByLabel("흑백")).not.toBeChecked();
    await humanPause(page, 500);
  });

  test("Step 2. 평면도 영역 자르기 및 축척 교정", async ({ page }) => {
    await openApp(page);
    await startEmptyStructure(page);
    const png = await createFloorPlanPng(page);
    await page.locator('.structure-tool-panel input[type="file"]').setInputFiles({
      name: "crop-plan.png",
      mimeType: "image/png",
      buffer: png,
    });
    const clickPlan = await floorPlanClicker(page, { widthPx: 1000, heightPx: 700 });

    await page.getByRole("button", { name: "영역 자르기" }).click();
    await clickPlan(80, 80);
    await clickPlan(920, 620);
    await expect(page.getByRole("button", { name: "자르기 해제" })).toBeVisible();
    await humanPause(page, 600);

    await page.getByRole("button", { name: "자르기 해제" }).click();
    await humanPause(page, 400);
  });

  test("Step 3. 벽 4개와 통로 직접 그리기 및 3D 구조 확인", async ({ page }) => {
    await openApp(page);
    await startEmptyStructure(page);
    await structureTool(page, "벽").click();
    const canvas = page.locator(".structure-canvas");
    await canvas.click({ position: { x: 220, y: 200 } });
    await canvas.click({ position: { x: 560, y: 200 } });
    await canvas.click({ position: { x: 560, y: 460 } });
    await canvas.click({ position: { x: 220, y: 460 } });
    await canvas.click({ position: { x: 220, y: 200 } });
    await page.keyboard.press("Escape");
    await expect(canvasStatus(page)).toContainText("벽 4개");
    await expect(canvasStatus(page)).toContainText("방 1개");
    await humanPause(page, 600);

    await structureTool(page, "통로").click();
    await canvas.click({ position: { x: 390, y: 200 } });
    await humanPause(page, 500);

    await page.getByRole("group", { name: "보기 모드" }).getByRole("button", { name: "Split" }).click();
    await expect(page.getByRole("group", { name: "3D 카메라 시점" })).toBeVisible({
      timeout: 15_000,
    });
    await humanPause(page, 700);
  });
});
