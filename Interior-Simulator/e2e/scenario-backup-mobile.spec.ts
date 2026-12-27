import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp } from "./helpers";

async function humanPause(page: Page, ms = 500) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 04: 모바일·패널 접기·키보드 사용성 점검", () => {
  test("Step 1. 데스크톱 좌·우 패널 접기로 풀스크린 캔버스 전환", async ({ page }) => {
    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await humanPause(page, 500);

    await page.getByRole("button", { name: "도구 패널 접기" }).click();
    await expect(page.getByRole("complementary", { name: "도구 패널" })).toHaveCount(0);
    await humanPause(page, 500);

    await page.getByRole("button", { name: "속성 패널 접기" }).click();
    await expect(page.getByRole("complementary", { name: "속성 패널" })).toHaveCount(0);
    await humanPause(page, 600);

    await page.getByRole("button", { name: "도구 패널 펼치기" }).click();
    await page.getByRole("button", { name: "속성 패널 펼치기" }).click();
    await expect(page.getByRole("complementary", { name: "도구 패널" })).toBeVisible();
    await humanPause(page, 500);
  });

  test("Step 2. 모바일(390×844) 84㎡ 2D·3D 반응형 레이아웃 확인", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await expect(canvasStatus(page)).toContainText("방 10개");
    await humanPause(page, 500);

    const overflow2d = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow2d).toBeLessThanOrEqual(2);

    await page.getByRole("group", { name: "보기 모드" }).getByRole("button", { name: "3D" }).click();
    await expect(page.locator("main canvas").first()).toBeVisible({ timeout: 15_000 });
    await humanPause(page, 700);

    const overflow3d = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow3d).toBeLessThanOrEqual(2);
  });
});
