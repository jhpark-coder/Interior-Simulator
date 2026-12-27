import { expect, test, type Page } from "@playwright/test";
import { answerNextPrompt, canvasStatus, loadSample, openApp, step } from "./helpers";

async function humanPause(page: Page, ms = 500) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 03: L자형 공간 리모델링 및 배치안 비교", () => {
  test("Step 1. L자형 구조 불러오기 및 벽 두께·높이 일괄 변경", async ({ page }) => {
    await openApp(page);
    await loadSample(page, /L자형/);
    await expect(canvasStatus(page)).toContainText("방 1개");
    await humanPause(page, 600);

    const bulk = page.locator("details", { hasText: "벽 일괄 변경" });
    await bulk.locator("summary").click();
    await bulk.locator(".structure-field", { hasText: "두께 (mm)" }).locator("input").fill("180");
    await bulk.locator(".structure-field", { hasText: "높이 (mm)" }).locator("input").fill("2500");
    await bulk.getByRole("button", { name: "적용" }).click();
    await humanPause(page, 600);

    await page.getByRole("group", { name: "보기 모드" }).getByRole("button", { name: "Split" }).click();
    await expect(page.getByRole("group", { name: "3D 카메라 시점" })).toBeVisible({
      timeout: 15_000,
    });
    await humanPause(page, 700);
  });

  test("Step 2. 배치안 A/B 생성 및 가구 복제·잠금 관리", async ({ page }) => {
    await openApp(page);
    await loadSample(page, /L자형/);
    await step(page, "가구 배치").click();

    await page.getByRole("button", { name: /^싱글 침대/ }).first().click();
    await page.getByRole("button", { name: "추가", exact: true }).click();
    await expect(canvasStatus(page)).toContainText("가구 1개");
    await humanPause(page, 500);

    await page.locator(".sim-right").getByRole("button", { name: "복제", exact: true }).click();
    await expect(canvasStatus(page)).toContainText("가구 2개");
    await page.locator(".sim-right").getByRole("button", { name: "잠금", exact: true }).click();
    await expect(page.locator(".sim-right").getByRole("button", { name: "잠금 해제" })).toBeVisible();
    await humanPause(page, 500);

    answerNextPrompt(page, "미니멀 배치안");
    await page.getByRole("button", { name: "새 배치", exact: true }).click();
    await expect(canvasStatus(page)).toContainText("가구 0개");
    await humanPause(page, 600);
  });
});
