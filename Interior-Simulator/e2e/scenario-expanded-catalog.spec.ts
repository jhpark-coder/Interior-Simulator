import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp, step } from "./helpers";

async function humanPause(page: Page, ms = 450) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

async function addFilteredItem(
  page: Page,
  tabName: RegExp,
  itemPattern: RegExp,
  target: { x: number; y: number }
) {
  const tabs = page.getByRole("group", { name: "공간별 가구 분류" });
  await tabs.getByRole("button", { name: tabName }).click();
  await page.getByRole("button", { name: itemPattern }).first().click();
  await humanPause(page, 250);
  const right = page.locator(".sim-right");
  await right.getByLabel("X (mm)").fill(String(target.x));
  await right.getByLabel("Y (mm)").fill(String(target.y));
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await humanPause(page, 350);
}

test.describe("시나리오 12: 대규모 가구 카탈로그(160종) 공간 필터 탐색 및 3D 렌더링", () => {
  test("Step 1. 공간별 탭(거실·드레스룸·서재·가전·소품)으로 신규 가구 5종 배치 및 3D Split 확인", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /114㎡ \(43평\) 4Bay/);
    await step(page, "가구 배치").click();
    await humanPause(page, 400);

    const tabs = page.getByRole("group", { name: "공간별 가구 분류" });
    await expect(tabs.getByRole("button", { name: /전체/ })).toContainText("160");

    // 1. 거실: ㄱ자 카우치 소파 (2800x1750, 거실·주방 x: 3200..6200)
    await addFilteredItem(page, /^거실/, /ㄱ자 카우치 소파 \(4인\)/, { x: 3300, y: 5000 });
    await expect(canvasStatus(page)).toContainText("가구 1개");

    // 2. 드레스룸·현관: 아치형 전신 거울 (600x350, 드레스룸 x: 8900..11600, y: 0..3600)
    await addFilteredItem(page, /^드레스룸·현관/, /아치형 전신 거울/, { x: 9600, y: 1200 });
    await expect(canvasStatus(page)).toContainText("가구 2개");

    // 3. 서재·취미: 디지털 피아노 (1380x420, 방 2 x: 6200..8900, y: 3600..8200)
    await addFilteredItem(page, /^서재·취미/, /디지털 피아노/, { x: 6800, y: 5400 });
    await expect(canvasStatus(page)).toContainText("가구 3개");

    // 4. 가전·설비: 스탠드 김치냉장고 (660x700, 거실·주방 x: 3200..6200)
    await addFilteredItem(page, /^가전·설비/, /스탠드 김치냉장고/, { x: 3600, y: 1200 });
    await expect(canvasStatus(page)).toContainText("가구 4개");

    // 5. 소품·반려동물: 원목 캣타워 (650x650, 방 3 x: 8900..11600, y: 3600..8200)
    await addFilteredItem(page, /^소품·반려동물/, /원목 캣타워/, { x: 9600, y: 5400 });
    await expect(canvasStatus(page)).toContainText("가구 5개");

    // 3D Split 렌더링 검증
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
});
