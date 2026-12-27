import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp } from "./helpers";

async function humanPause(page: Page, ms = 500) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 09: 한국형 집 모양 템플릿 5종 불러오기 및 3D 확인", () => {
  test("Step 1. 원룸(24㎡)·투룸(46㎡)·59㎡ 3Bay 템플릿을 순차 불러와 구조 오류 없음을 확인", async ({
    page,
  }) => {
    await openApp(page);
    await loadSample(page, /원룸·오피스텔 24㎡/);
    await expect(canvasStatus(page)).toContainText("방 2개");
    await expect(page.getByText("발견된 구조 오류가 없습니다.")).toBeVisible();
    await humanPause(page, 500);

    await page.getByRole("button", { name: /투룸 신혼집 46㎡/ }).click();
    await expect(canvasStatus(page)).toContainText("방 4개");
    await expect(page.getByText("발견된 구조 오류가 없습니다.")).toBeVisible();
    await humanPause(page, 500);

    await page.getByRole("button", { name: /59㎡ \(25평\) 3Bay/ }).click();
    await expect(canvasStatus(page)).toContainText("방 6개");
    await expect(page.getByText("발견된 구조 오류가 없습니다.")).toBeVisible();
    await humanPause(page, 500);
  });

  test("Step 2. 84㎡ 타워형·114㎡ 4Bay 대형 아파트 불러오기 및 Split 3D 렌더링 확인", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ \(34평\) 타워형/);
    await expect(canvasStatus(page)).toContainText("방 5개");
    await expect(page.getByText("발견된 구조 오류가 없습니다.")).toBeVisible();
    await humanPause(page, 500);

    await page.getByRole("button", { name: /114㎡ \(43평\) 4Bay/ }).click();
    await expect(canvasStatus(page)).toContainText("방 8개");
    await expect(page.getByText("발견된 구조 오류가 없습니다.")).toBeVisible();
    await humanPause(page, 500);

    await page.getByRole("group", { name: "보기 모드" }).getByRole("button", { name: "Split" }).click();
    await expect(page.getByRole("group", { name: "3D 카메라 시점" })).toBeVisible({
      timeout: 15_000,
    });
    await humanPause(page, 700);
    expect(errors).toEqual([]);
  });
});
