import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp, step, waitForStoredProject } from "./helpers";

async function humanPause(page: Page, ms = 500) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 11: 방별 추천 가구 세트 원클릭 배치 및 3D 확인", () => {
  test("Step 1. 84㎡ 아파트에 거실·침실·서재 세트를 원클릭으로 배치하고 3D Split 렌더링 확인", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await humanPause(page, 400);

    await page.getByRole("button", { name: "+ 거실 세트" }).click();
    await expect(canvasStatus(page)).toContainText("가구 4개");
    await humanPause(page, 500);

    await page.getByRole("button", { name: "+ 침실 세트" }).click();
    await expect(canvasStatus(page)).toContainText("가구 7개");
    await humanPause(page, 500);

    await page.getByRole("button", { name: "+ 서재 세트" }).click();
    await expect(canvasStatus(page)).toContainText("가구 11개");
    await humanPause(page, 500);

    await page
      .getByRole("group", { name: "보기 모드" })
      .getByRole("button", { name: "Split" })
      .click();
    await expect(page.getByRole("group", { name: "3D 카메라 시점" })).toBeVisible({
      timeout: 15_000,
    });
    await humanPause(page, 700);
    expect(errors).toEqual([]);
  });

  test("Step 2. 추천 세트 배치 후 실행 취소로 일괄 복원 및 저장·재열기 확인", async ({
    page,
  }) => {
    await openApp(page);
    await loadSample(page, /59㎡ \(25평\) 3Bay/);
    await step(page, "가구 배치").click();
    await humanPause(page, 400);

    await page.getByRole("button", { name: "+ 거실 세트" }).click();
    await expect(canvasStatus(page)).toContainText("가구 4개");
    await humanPause(page, 400);

    await page.getByRole("button", { name: "+ 침실 세트" }).click();
    await expect(canvasStatus(page)).toContainText("가구 7개");
    await humanPause(page, 400);

    // 한 번의 실행 취소로 마지막 침실 세트(3개)가 통째로 되돌려진다.
    await page.keyboard.press("Control+z");
    await expect(canvasStatus(page)).toContainText("가구 4개");
    await humanPause(page, 400);

    await waitForStoredProject(page, (p) => {
      const scenarios = p.scenarios as Array<{ furniture?: unknown[] }>;
      return scenarios.some((s) => Array.isArray(s.furniture) && s.furniture.length === 4);
    });

    await page.reload();
    await step(page, "가구 배치").click();
    await expect(canvasStatus(page)).toContainText("가구 4개");
    await humanPause(page, 500);
  });
});
