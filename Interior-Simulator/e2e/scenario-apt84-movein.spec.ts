import { expect, test, type Page } from "@playwright/test";
import {
  answerNextPrompt,
  canvasStatus,
  createPhotoPng,
  loadSample,
  openApp,
  openMoreMenu,
  step,
  waitForStoredProject,
} from "./helpers";

async function humanPause(page: Page, ms = 550) {
  if (process.env.LIVE_REPLAY === "1") {
    await page.waitForTimeout(ms);
  }
}

async function addCatalogItem(
  page: Page,
  namePattern: RegExp,
  target?: { x: number; y: number }
) {
  await page.getByRole("button", { name: namePattern }).first().click();
  await humanPause(page, 350);
  if (target) {
    const right = page.locator(".sim-right");
    await right.getByLabel("X (mm)").fill(String(target.x));
    await right.getByLabel("Y (mm)").fill(String(target.y));
    await humanPause(page, 300);
  }
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await humanPause(page, 400);
}

test.describe("시나리오 01: 84㎡ 아파트 입주 인테리어", () => {
  test("Step 1. 프로젝트 생성 및 84㎡ 아파트 2D/3D 구조 확인", async ({ page }) => {
    await openApp(page);
    await page.getByRole("textbox", { name: "프로젝트 이름" }).fill("우리집 84㎡ 인테리어");
    await humanPause(page, 400);

    await loadSample(page, /84㎡ 방 3개 아파트/);
    await expect(canvasStatus(page)).toContainText("벽 35개");
    await expect(canvasStatus(page)).toContainText("방 10개");
    await humanPause(page, 600);

    const viewGroup = page.getByRole("group", { name: "보기 모드" });
    await viewGroup.getByRole("button", { name: "Split" }).click();
    const cameraHud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(cameraHud).toBeVisible({ timeout: 15_000 });
    await humanPause(page, 700);

    await cameraHud.getByRole("button", { name: "위에서" }).click();
    await humanPause(page, 600);
    await cameraHud.getByRole("button", { name: "정면" }).click();
    await humanPause(page, 600);
    await cameraHud.getByRole("button", { name: "기본 시점" }).click();
    await humanPause(page, 500);
  });

  test("Step 2. 방별 가구 배치(안방 침대·거실 소파·방2 책상) 및 통행 폭 점검", async ({
    page,
  }) => {
    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await humanPause(page, 500);

    await addCatalogItem(page, /^싱글 침대/, { x: 2250, y: 8650 });
    await expect(canvasStatus(page)).toContainText("가구 1개");
    await page.locator(".sim-right").getByRole("button", { name: "+90°" }).click();
    await humanPause(page, 450);

    await addCatalogItem(page, /^3인 소파/, { x: 6000, y: 8000 });
    await expect(canvasStatus(page)).toContainText("가구 2개");

    await addCatalogItem(page, /^스탠다드 책상/, { x: 1650, y: 3050 });
    await expect(canvasStatus(page)).toContainText("가구 3개");

    await page.getByLabel("통행 폭").check();
    await expect(canvasStatus(page)).toContainText("좁은 통로");
    await humanPause(page, 700);

    await page.getByRole("group", { name: "보기 모드" }).getByRole("button", { name: "Split" }).click();
    await humanPause(page, 800);
  });

  test("Step 3. 배치안 비교 및 공간 기록(메모·사진) 작성", async ({ page }) => {
    await openApp(page);
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await addCatalogItem(page, /^싱글 침대/, { x: 2250, y: 8650 });

    answerNextPrompt(page, "배치안 B");
    await page.getByRole("button", { name: "새 배치", exact: true }).click();
    await expect(canvasStatus(page)).toContainText("가구 0개");
    await humanPause(page, 500);

    const scenarioSelect = page.getByLabel("활성 배치안");
    const firstValue = await scenarioSelect.locator("option").first().getAttribute("value");
    if (firstValue) await scenarioSelect.selectOption(firstValue);
    await expect(canvasStatus(page)).toContainText("가구 1개");
    await humanPause(page, 500);

    const more = await openMoreMenu(page);
    await more.getByRole("button", { name: "공간 기록 열기" }).click();
    await expect(page.getByRole("button", { name: "핀 배치 종료" })).toBeVisible();
    await page.locator(".structure-canvas").click({ position: { x: 420, y: 320 } });
    await expect(canvasStatus(page)).toContainText("기록 1개");

    await page.getByRole("textbox", { name: "제목" }).fill("거실 채광 확인");
    await page.getByRole("textbox", { name: "메모" }).fill("오후 3시 남향 햇빛 확인");
    await page.locator('input[type="file"][accept="image/*"]').setInputFiles({
      name: "living-room.png",
      mimeType: "image/png",
      buffer: await createPhotoPng(page, "#e2c8a8"),
    });
    await expect(page.locator(".memory-photo-grid figure")).toHaveCount(1);
    await humanPause(page, 700);
  });

  test("Step 4. 3D 1인칭 걷기 확인 및 새로고침 복원", async ({ page }) => {
    await openApp(page);
    await page.getByRole("textbox", { name: "프로젝트 이름" }).fill("84㎡ 복원 확인");
    await loadSample(page, /84㎡ 방 3개 아파트/);
    await step(page, "가구 배치").click();
    await addCatalogItem(page, /^3인 소파/, { x: 6000, y: 8000 });

    await step(page, "구경하기").click();
    const cameraHud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(cameraHud).toBeVisible({ timeout: 15_000 });
    await humanPause(page, 700);

    await cameraHud.getByRole("button", { name: "1인칭 걷기" }).click();
    await expect(page.getByText(/WASD/)).toBeVisible();
    await humanPause(page, 700);

    await cameraHud.getByRole("button", { name: "기본 시점" }).click();
    await waitForStoredProject(page, (project) => project.name === "84㎡ 복원 확인");

    await page.reload();
    await expect(page.getByRole("textbox", { name: "프로젝트 이름" })).toHaveValue("84㎡ 복원 확인");
    await step(page, "가구 배치").click();
    await expect(canvasStatus(page)).toContainText("가구 1개");
    await humanPause(page, 600);
  });
});
