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

/**
 * LIVE_REPLAY=1(실시간 중계)일 때만 사람이 조작하는 속도로 잠시 멈춰
 * 화면 변화를 눈으로 따라갈 수 있게 한다. CI에서는 0ms로 즉시 진행한다.
 */
async function humanPause(page: Page, ms = 650) {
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
  await humanPause(page, 400);
  if (target) {
    const right = page.locator(".sim-right");
    await right.getByLabel("X (mm)").fill(String(target.x));
    await right.getByLabel("Y (mm)").fill(String(target.y));
    await humanPause(page, 350);
  }
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await humanPause(page, 500);
}

test("실사용자 시나리오: 84㎡ 아파트 불러오기 → 2D/3D 확인 → 가구 배치·동선 점검·배치안 비교 → 공간 기록 → 3D 1인칭 구경 → 새로고침 복원", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openApp(page);

  await test.step("1. 새 집 프로젝트 이름을 정하고 84㎡ 아파트 구조를 불러온다", async () => {
    const nameInput = page.getByRole("textbox", { name: "프로젝트 이름" });
    await nameInput.fill("우리집 84㎡ 인테리어");
    await humanPause(page, 500);

    await loadSample(page, /84㎡ 방 3개 아파트/);
    await expect(canvasStatus(page)).toContainText("벽 35개");
    await expect(canvasStatus(page)).toContainText("방 10개");
    await humanPause(page, 800);
  });

  await test.step("2. Split 화면으로 2D 도면과 3D 집 구조를 나란히 둘러본다", async () => {
    const viewGroup = page.getByRole("group", { name: "보기 모드" });
    await viewGroup.getByRole("button", { name: "Split" }).click();
    const cameraHud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(cameraHud).toBeVisible({ timeout: 15_000 });
    await humanPause(page, 900);

    await cameraHud.getByRole("button", { name: "위에서" }).click();
    await humanPause(page, 700);
    await cameraHud.getByRole("button", { name: "정면" }).click();
    await humanPause(page, 700);
    await cameraHud.getByRole("button", { name: "기본 시점" }).click();
    await humanPause(page, 700);

    await viewGroup.getByRole("button", { name: "2D" }).click();
    await humanPause(page, 500);
  });

  await test.step("3. 가구 배치 단계에서 침대·소파·책상을 배치하고 회전 및 통행 폭을 확인한다", async () => {
    await step(page, "가구 배치").click();
    await humanPause(page, 600);

    // 안방(방 1)에 침대 배치 후 90도 회전
    await addCatalogItem(page, /^싱글 침대/, { x: 2250, y: 8650 });
    await expect(canvasStatus(page)).toContainText("가구 1개");
    await page.locator(".sim-right").getByRole("button", { name: "+90°" }).click();
    await humanPause(page, 550);

    // 거실에 3인 소파, 방 2에 스탠다드 책상 배치
    await addCatalogItem(page, /^3인 소파/, { x: 6000, y: 8000 });
    await expect(canvasStatus(page)).toContainText("가구 2개");
    await addCatalogItem(page, /^스탠다드 책상/, { x: 1650, y: 3050 });
    await expect(canvasStatus(page)).toContainText("가구 3개");

    // 통행 폭 시각화 켜서 동선 확인
    await page.getByLabel("통행 폭").check();
    await expect(canvasStatus(page)).toContainText("좁은 통로");
    await humanPause(page, 800);

    // Split으로 가구가 올라간 3D 모습 확인
    const viewGroup = page.getByRole("group", { name: "보기 모드" });
    await viewGroup.getByRole("button", { name: "Split" }).click();
    await humanPause(page, 900);
    await viewGroup.getByRole("button", { name: "2D" }).click();
  });

  await test.step("4. 현재 배치를 복제해 배치안 B를 만들고 비교한다", async () => {
    await page.getByRole("button", { name: "복제", exact: true }).first().click();
    await humanPause(page, 600);

    answerNextPrompt(page, "배치안 B");
    await page.getByRole("button", { name: "새 배치", exact: true }).click();
    await expect(canvasStatus(page)).toContainText("가구 0개");
    await humanPause(page, 600);

    // 원래 배치안으로 다시 전환해 가구 3개 유지 확인
    const scenarioSelect = page.getByLabel("활성 배치안");
    const firstValue = await scenarioSelect.locator("option").first().getAttribute("value");
    if (firstValue) {
      await scenarioSelect.selectOption(firstValue);
    }
    await expect(canvasStatus(page)).toContainText("가구 3개");
    await humanPause(page, 700);
  });

  await test.step("5. 공간 기록에 거실 채광 메모와 사진을 남긴다", async () => {
    const more = await openMoreMenu(page);
    await more.getByRole("button", { name: "공간 기록 열기" }).click();
    await expect(page.getByRole("button", { name: "핀 배치 종료" })).toBeVisible();
    await humanPause(page, 600);

    await page.locator(".structure-canvas").click({ position: { x: 420, y: 320 } });
    await expect(canvasStatus(page)).toContainText("기록 1개");
    await humanPause(page, 500);

    await page.getByRole("textbox", { name: "제목" }).fill("거실 채광 확인");
    await page.getByRole("textbox", { name: "메모" }).fill("오후 3시 기준 남향 햇빛이 깊게 들어옴");
    const photo = await createPhotoPng(page, "#e2c8a8");
    await page.locator('input[type="file"][accept="image/*"]').setInputFiles({
      name: "living-room.png",
      mimeType: "image/png",
      buffer: photo,
    });
    await expect(page.locator(".memory-photo-grid figure")).toHaveCount(1);
    await humanPause(page, 750);
  });

  await test.step("6. 3D 구경하기에서 전체 공간과 1인칭 걷기를 확인한다", async () => {
    await step(page, "구경하기").click();
    const cameraHud = page.getByRole("group", { name: "3D 카메라 시점" });
    await expect(cameraHud).toBeVisible({ timeout: 15_000 });
    await humanPause(page, 900);

    await cameraHud.getByRole("button", { name: "1인칭 걷기" }).click();
    await expect(page.getByText(/WASD/)).toBeVisible();
    await humanPause(page, 900);

    await cameraHud.getByRole("button", { name: "기본 시점" }).click();
    await humanPause(page, 700);
  });

  await test.step("7. 자동 저장 후 페이지를 새로고침해도 모든 작업이 그대로 복원된다", async () => {
    await waitForStoredProject(
      page,
      (project) =>
        project.name === "우리집 84㎡ 인테리어" && project.memoryPins.length === 1
    );

    await page.reload();
    await expect(page.getByRole("textbox", { name: "프로젝트 이름" })).toHaveValue(
      "우리집 84㎡ 인테리어"
    );
    await step(page, "가구 배치").click();
    await expect(canvasStatus(page)).toContainText("가구 3개");
    await humanPause(page, 800);
  });
});
