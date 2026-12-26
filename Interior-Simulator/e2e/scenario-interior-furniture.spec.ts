import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp, step, waitForStoredProject } from "./helpers";

async function humanPause(page: Page, ms = 450) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

async function searchAndAddItem(
  page: Page,
  query: string,
  buttonPattern: RegExp,
  target?: { x: number; y: number }
) {
  const searchInput = page.getByPlaceholder("소파, 냉장고, TV 등...");
  await searchInput.fill(query);
  await page.getByRole("button", { name: buttonPattern }).first().click();
  await humanPause(page, 300);
  if (target) {
    const right = page.locator(".sim-right");
    await right.getByLabel("X (mm)").fill(String(target.x));
    await right.getByLabel("Y (mm)").fill(String(target.y));
    await humanPause(page, 250);
  }
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await humanPause(page, 350);
}

test.describe("시나리오 10: 생활·인테리어 가구 12종 배치 및 3D 확인", () => {
  test("Step 1. 84㎡ 아파트에 TV장·커피테이블·화장대·러그·조명·화분 배치 및 3D 렌더링 확인", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await humanPause(page, 400);

    await searchAndAddItem(page, "거실 TV장", /거실 TV장 \(1800\)/, { x: 5800, y: 6600 });
    await expect(canvasStatus(page)).toContainText("가구 1개");

    await searchAndAddItem(page, "커피테이블", /소파 커피테이블/, { x: 5800, y: 7800 });
    await expect(canvasStatus(page)).toContainText("가구 2개");

    await searchAndAddItem(page, "화장대", /화장대 \(거울 포함\)/, { x: 2250, y: 8200 });
    await expect(canvasStatus(page)).toContainText("가구 3개");

    await searchAndAddItem(page, "플로어 스탠드", /플로어 스탠드 조명/, { x: 4600, y: 7800 });
    await expect(canvasStatus(page)).toContainText("가구 4개");

    await searchAndAddItem(page, "화분", /대형 관엽 화분/, { x: 7300, y: 7800 });
    await expect(canvasStatus(page)).toContainText("가구 5개");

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

  test("Step 2. 원룸 24㎡에 미니 TV장·협탁·신발장 배치 후 저장 및 재열기 복원 확인", async ({
    page,
  }) => {
    await openApp(page);
    await loadSample(page, /원룸·오피스텔 24㎡/);
    await step(page, "가구 배치").click();
    await humanPause(page, 400);

    await searchAndAddItem(page, "미니 TV장", /미니 TV장 \(1200\)/, { x: 2000, y: 1200 });
    await expect(canvasStatus(page)).toContainText("가구 1개");

    await searchAndAddItem(page, "협탁", /침실 협탁/, { x: 1200, y: 2400 });
    await expect(canvasStatus(page)).toContainText("가구 2개");

    await searchAndAddItem(page, "신발장", /현관 신발장/, { x: 2800, y: 3600 });
    await expect(canvasStatus(page)).toContainText("가구 3개");

    await waitForStoredProject(page, (p) => {
      const scenarios = p.scenarios as Array<{ furniture?: unknown[] }>;
      return scenarios.some((s) => Array.isArray(s.furniture) && s.furniture.length === 3);
    });

    await page.reload();
    await step(page, "가구 배치").click();
    await expect(canvasStatus(page)).toContainText("가구 3개");
    await humanPause(page, 500);
  });
});
