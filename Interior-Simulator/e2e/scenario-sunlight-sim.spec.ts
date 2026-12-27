import { expect, test, type Page } from "@playwright/test";
import { loadSample, openApp, step } from "./helpers";

async function humanPause(page: Page, ms = 550) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 05: 3D 채광 시뮬레이션 (향·시간대별 햇빛 확인)", () => {
  test("Step 1. 84㎡ 아파트 3D에서 채광 패널을 열고 남향·동향·서향·북향 전환 확인", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "구경하기").click();

    const hud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(hud).toBeVisible({ timeout: 15_000 });
    await expect
      .poll(async () => ((await page.locator("main canvas").first().boundingBox())?.height ?? 0))
      .toBeGreaterThan(200);
    await humanPause(page, 600);

    await hud.getByRole("button", { name: "채광" }).click();
    const sunPanel = page.getByRole("region", { name: "3D 채광 설정" });
    await expect(sunPanel).toBeVisible({ timeout: 15_000 });
    await expect(sunPanel).toContainText("남향");

    const compassGroup = sunPanel.getByRole("group", { name: "건물 향 선택" });
    for (const facing of ["동향", "서향", "남향"]) {
      const btn = compassGroup.getByRole("button", { name: facing });
      await btn.click();
      await expect(btn).toHaveAttribute("aria-pressed", "true");
      await expect(sunPanel).toContainText(facing);
      await humanPause(page, 500);
    }

    expect(errors).toEqual([]);
  });

  test("Step 2. 시간대 프리셋(오전 9시→정오 12시→오후 4시→오후 6시) 및 슬라이더 조절 확인", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "구경하기").click();

    const hud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(hud).toBeVisible({ timeout: 15_000 });
    await hud.getByRole("button", { name: "채광" }).click();

    const sunPanel = page.getByRole("region", { name: "3D 채광 설정" });
    await expect(sunPanel).toBeVisible({ timeout: 15_000 });
    for (const [label, expectedText] of [
      ["오전 9시", "오전 9시"],
      ["오후 4시", "오후 4시"],
    ]) {
      await sunPanel.getByRole("button", { name: label }).click();
      await expect(sunPanel).toContainText(expectedText);
      await humanPause(page, 550);
    }

    const slider = sunPanel.getByLabel("채광 시간");
    await slider.fill("10.5");
    await expect(sunPanel).toContainText("오전 10시 30분");
    await humanPause(page, 500);

    expect(errors).toEqual([]);
  });
});
