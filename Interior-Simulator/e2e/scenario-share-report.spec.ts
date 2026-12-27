import { expect, test, type Page } from "@playwright/test";
import { canvasStatus, loadSample, openApp, openMoreMenu, step } from "./helpers";

async function humanPause(page: Page, ms = 450) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 13: 2D·3D 배치안 공유 카드(PNG) 생성 및 다운로드", () => {
  test("Step 1. 84㎡ 아파트에 추천 세트 배치 후 Split 모드에서 고화질 PNG 공유 카드 저장", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await page.getByRole("button", { name: "+ 거실 세트" }).click();
    await expect(canvasStatus(page)).toContainText("가구 4개");
    await humanPause(page, 400);

    await page
      .getByRole("group", { name: "보기 모드" })
      .getByRole("button", { name: "Split" })
      .click();
    await expect(page.getByRole("group", { name: "3D 카메라 시점" })).toBeVisible({
      timeout: 15_000,
    });
    await humanPause(page, 500);

    const downloadPromise = page.waitForEvent("download");
    const more = await openMoreMenu(page);
    await more.getByRole("button", { name: "배치안 공유 카드 저장 (PNG)" }).click();

    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain("공유카드.png");
    const stream = await download.createReadStream();
    expect(stream).not.toBeNull();
    let totalBytes = 0;
    if (stream) {
      for await (const chunk of stream) {
        totalBytes += (chunk as Buffer).length;
      }
    }
    expect(totalBytes).toBeGreaterThan(5_000);
    expect(errors).toEqual([]);
  });
});
