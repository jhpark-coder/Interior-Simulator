import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp, step } from "./helpers";

async function humanPause(page: Page, ms = 450) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 15: 3D 야간 무드등·바닥 패턴 전환 및 3D 가구 선택·회전", () => {
  test("Step 1. 84㎡ 아파트에 서재 세트(스탠드 조명 포함) 배치 후 야간 무드등·바닥 패턴·3D 회전 확인", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await page.getByRole("button", { name: "+ 서재 세트" }).click();
    await expect(canvasStatus(page)).toContainText("가구 4개");
    await humanPause(page, 400);

    await page
      .getByRole("group", { name: "보기 모드" })
      .getByRole("button", { name: "Split" })
      .click();
    const cameraHud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(cameraHud).toBeVisible({ timeout: 15_000 });
    await humanPause(page, 500);

    // 1. 야간 무드등 토글 ON / OFF
    const nightBtn = cameraHud.getByRole("button", { name: "야간 무드등" });
    await nightBtn.click();
    await expect(nightBtn).toHaveAttribute("aria-pressed", "true");
    await humanPause(page, 600);

    // 2. 바닥 패턴 패널 열고 헤링본 -> 포세린 타일 -> 원목 마루 전환
    await cameraHud.getByRole("button", { name: "바닥 패턴" }).click();
    const floorPanel = page.getByRole("region", { name: "3D 바닥 패턴 설정" });
    await expect(floorPanel).toBeVisible();

    await floorPanel.getByRole("button", { name: "헤링본" }).click();
    await expect(floorPanel).toContainText("헤링본");
    await humanPause(page, 400);

    await floorPanel.getByRole("button", { name: "포세린 타일" }).click();
    await expect(floorPanel).toContainText("포세린 타일");
    await humanPause(page, 400);

    await floorPanel.getByRole("button", { name: "원목 마루" }).click();
    await expect(floorPanel).toContainText("원목 마루");

    // 3. 선택된 가구 3D HUD 빠른 +90° 회전 확인
    const quickRotate = cameraHud.getByRole("button", { name: /\+90°$/ });
    await expect(quickRotate).toBeVisible();
    await quickRotate.click();
    await humanPause(page, 400);

    // 야간 무드등 OFF
    await nightBtn.click();
    await expect(nightBtn).toHaveAttribute("aria-pressed", "false");
    expect(errors).toEqual([]);
  });
});
