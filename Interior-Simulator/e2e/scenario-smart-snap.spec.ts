import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp, step } from "./helpers";

async function humanPause(page: Page, ms = 450) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 14: 2D 벽 밀착 스냅·자동 회전 및 실시간 거리 가이드선", () => {
  test("Step 1. 가구 배치 후 벽 밀착·거리 가이드 토글 및 원클릭 벽 밀착 정렬 확인", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await humanPause(page, 400);

    // 기본으로 벽 밀착 & 거리 가이드 토글이 켜져 있다.
    const wallSnapToggle = page.getByLabel("벽 밀착");
    const guideToggle = page.getByLabel("거리 가이드");
    await expect(wallSnapToggle).toBeChecked();
    await expect(guideToggle).toBeChecked();

    // 거실에 소파 배치
    await page.getByPlaceholder("소파, 냉장고, TV 등...").fill("3인 소파");
    await page.getByRole("button", { name: /^3인 소파/ }).first().click();
    const right = page.locator(".sim-right");
    await right.getByLabel("X (mm)").fill("5400");
    await right.getByLabel("Y (mm)").fill("7600");
    await page.getByRole("button", { name: "추가", exact: true }).click();
    await expect(canvasStatus(page)).toContainText("가구 1개");
    await humanPause(page, 400);

    const beforeX = await right.getByLabel("X (mm)").inputValue();
    const beforeY = await right.getByLabel("Y (mm)").inputValue();

    // 원클릭 '벽에 밀착' 실행 -> 좌표나 회전이 가장 가까운 벽 기준으로 자동 보정됨
    await right.getByRole("button", { name: "벽에 밀착" }).click();
    await humanPause(page, 400);

    const afterX = await right.getByLabel("X (mm)").inputValue();
    const afterY = await right.getByLabel("Y (mm)").inputValue();
    expect(afterX !== beforeX || afterY !== beforeY).toBe(true);

    // 토글 끄기/켜기 동작 확인
    await guideToggle.uncheck();
    await expect(guideToggle).not.toBeChecked();
    await guideToggle.check();
    await expect(guideToggle).toBeChecked();

    await wallSnapToggle.uncheck();
    await expect(wallSnapToggle).not.toBeChecked();
    await wallSnapToggle.check();
    await expect(wallSnapToggle).toBeChecked();

    expect(errors).toEqual([]);
  });
});
