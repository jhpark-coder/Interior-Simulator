import { expect, test, type Page } from "@playwright/test";
import { answerNextPrompt, loadSample, openApp, step, waitForStoredProject } from "./helpers";

async function humanPause(page: Page, ms = 550) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

test.describe("시나리오 06: 인테리어 무드 프리셋 적용 및 배치안별 독립 비교", () => {
  test("Step 1. 84㎡ 배치안에서 화이트 우드·모던 그레이·딥 월넛 프리셋 전환 및 3D 확인", async ({
    page,
  }) => {
    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await page.getByRole("group", { name: "보기 모드" }).getByRole("button", { name: "Split" }).click();
    await expect(page.getByRole("group", { name: "3D 카메라 시점" })).toBeVisible({
      timeout: 15_000,
    });

    const moodGroup = page.getByRole("group", { name: "인테리어 무드 프리셋" });
    const wallInput = page.getByLabel("전체 벽 색상");
    const floorInput = page.getByLabel("전체 바닥 색상");

    for (const [name, expectedWall, expectedFloor] of [
      ["화이트 우드", "#f7f4ef", "#d3b38c"],
      ["모던 그레이", "#eef0f2", "#b8bec4"],
      ["딥 월넛", "#f2ede6", "#7c5a41"],
    ]) {
      const btn = moodGroup.getByRole("button", { name });
      await btn.click();
      await expect(btn).toHaveAttribute("aria-pressed", "true");
      await expect(wallInput).toHaveValue(expectedWall);
      await expect(floorInput).toHaveValue(expectedFloor);
      await humanPause(page, 600);
    }
  });

  test("Step 2. 배치안 A(화이트 우드)와 배치안 B(모던 그레이) 독립 유지 및 새로고침 복원", async ({
    page,
  }) => {
    await openApp(page);
    await page.getByRole("textbox", { name: "프로젝트 이름" }).fill("무드 프리셋 비교");
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();

    const moodGroup = page.getByRole("group", { name: "인테리어 무드 프리셋" });
    await moodGroup.getByRole("button", { name: "화이트 우드" }).click();
    await expect(moodGroup.getByRole("button", { name: "화이트 우드" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await humanPause(page, 500);

    answerNextPrompt(page, "모던 배치안");
    await page.getByRole("button", { name: "새 배치", exact: true }).click();
    await moodGroup.getByRole("button", { name: "모던 그레이" }).click();
    await expect(moodGroup.getByRole("button", { name: "모던 그레이" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await humanPause(page, 500);

    // 첫 번째 배치안으로 돌아오면 화이트 우드가 그대로 유지된다.
    const scenarioSelect = page.getByLabel("활성 배치안");
    const firstValue = await scenarioSelect.locator("option").first().getAttribute("value");
    if (firstValue) await scenarioSelect.selectOption(firstValue);
    await expect(moodGroup.getByRole("button", { name: "화이트 우드" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await waitForStoredProject(page, (project) => project.name === "무드 프리셋 비교");
    await page.reload();
    await step(page, "가구 배치").click();
    await expect(moodGroup.getByRole("button", { name: "화이트 우드" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await humanPause(page, 600);
  });
});
