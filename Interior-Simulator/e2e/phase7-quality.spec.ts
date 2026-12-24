import { expect, test } from "@playwright/test";
import { canvasStatus, loadSample, openApp, step } from "./helpers";

test.describe("Phase 7 제품 품질: 접근성·모바일·시각 렌더링", () => {
  test("키보드만으로 주요 단계 전환·보기 모드·더보기 메뉴·캔버스 확대/축소를 조작한다", async ({
    page,
  }) => {
    await openApp(page);

    // 첫 Tab으로 건너뛰기 링크에 도달할 수 있다.
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "작업 영역으로 건너뛰기" });
    await expect(skipLink).toBeFocused();

    // 보기 모드 버튼 그룹이 aria-pressed를 반영하고 키보드로 전환된다.
    const viewGroup = page.getByRole("group", { name: "보기 모드" });
    const btn2d = viewGroup.getByRole("button", { name: "2D" });
    const btnSplit = viewGroup.getByRole("button", { name: "Split" });
    const btn3d = viewGroup.getByRole("button", { name: "3D" });

    await expect(btn2d).toHaveAttribute("aria-pressed", "true");
    await btnSplit.focus();
    await page.keyboard.press("Enter");
    await expect(btnSplit).toHaveAttribute("aria-pressed", "true");
    await expect(btn2d).toHaveAttribute("aria-pressed", "false");

    await btn3d.focus();
    await page.keyboard.press("Space");
    await expect(btn3d).toHaveAttribute("aria-pressed", "true");

    await btn2d.focus();
    await page.keyboard.press("Enter");
    await expect(btn2d).toHaveAttribute("aria-pressed", "true");

    // 캔버스 확대/축소 버튼이 키보드와 터치 환경에서 배율을 변경한다.
    const beforeScale = await canvasStatus(page).textContent();
    await page.getByRole("button", { name: "확대" }).focus();
    await page.keyboard.press("Enter");
    await expect(canvasStatus(page)).not.toHaveText(beforeScale ?? "");

    await page.getByRole("button", { name: "축소" }).focus();
    await page.keyboard.press("Enter");

    // 더보기 메뉴를 키보드로 열고 Escape로 닫으면 트리거 버튼으로 포커스가 돌아온다.
    const moreButton = page.getByRole("button", { name: "더보기", exact: true });
    await moreButton.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("region", { name: "더보기" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: "더보기" })).toBeHidden();
    await expect(moreButton).toBeFocused();

    // 작업 단계 전환도 키보드로 동작한다.
    const arrangeStep = step(page, "가구 배치");
    await arrangeStep.focus();
    await page.keyboard.press("Enter");
    await expect(arrangeStep).toHaveAttribute("aria-current", "step");
  });

  test("모바일 화면(390×844)에서 2D·Split·3D 레이아웃이 가로로 넘치지 않는다", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openApp(page);

    const assertNoHorizontalOverflow = async () => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(2);
    };

    await assertNoHorizontalOverflow();

    // 84㎡ 샘플 로드 후 2D 확인
    await loadSample(page, /84㎡/);
    await expect(canvasStatus(page)).toContainText("방 10개");
    await assertNoHorizontalOverflow();

    // 더보기 메뉴가 화면 밖으로 잘리지 않는다.
    await page.getByRole("button", { name: "더보기", exact: true }).click();
    const popover = page.getByRole("region", { name: "더보기" });
    await expect(popover).toBeVisible();
    const popoverBox = await popover.boundingBox();
    expect(popoverBox).not.toBeNull();
    expect(popoverBox!.x).toBeGreaterThanOrEqual(0);
    expect(popoverBox!.x + popoverBox!.width).toBeLessThanOrEqual(392);
    await page.keyboard.press("Escape");

    // Split 보기와 3D 보기에서도 가로 오버플로가 없다.
    const viewGroup = page.getByRole("group", { name: "보기 모드" });
    await viewGroup.getByRole("button", { name: "Split" }).click();
    await assertNoHorizontalOverflow();

    await viewGroup.getByRole("button", { name: "3D" }).click();
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15_000 });
    await assertNoHorizontalOverflow();
  });

  test("표준 샘플 구조(L자형·84㎡)의 2D·3D 화면이 오류 없이 정상 렌더링된다", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await openApp(page);

    await loadSample(page, /L자형/);
    for (const [index, samplePattern] of [/L자형/, /84㎡/].entries()) {
      if (index > 0) {
        await page.getByRole("button", { name: samplePattern }).click();
      }
      const structureCanvas = page.locator(".structure-canvas canvas").first();
      await expect(structureCanvas).toBeVisible();
      const box2d = await structureCanvas.boundingBox();
      expect(box2d?.width ?? 0).toBeGreaterThan(200);
      expect(box2d?.height ?? 0).toBeGreaterThan(200);

      if (process.env.VISUAL_SNAPSHOT === "1") {
        const tag = samplePattern.source.includes("84") ? "apt84" : "lshape";
        await expect(page.locator(".structure-canvas")).toHaveScreenshot(
          `structure-2d-${tag}.png`,
          { maxDiffPixelRatio: 0.03 }
        );
      }
    }

    // 가구 배치 2D 캔버스 확인
    await step(page, "가구 배치").click();
    const scenarioCanvas = page.locator(".structure-canvas canvas").first();
    await expect(scenarioCanvas).toBeVisible();
    if (process.env.VISUAL_SNAPSHOT === "1") {
      await expect(page.locator(".structure-canvas")).toHaveScreenshot(
        "scenario-2d-apt84.png",
        { maxDiffPixelRatio: 0.03 }
      );
    }

    // 3D 구경하기 렌더링 확인
    await step(page, "구경하기").click();
    const sceneCanvas = page.locator("main canvas").first();
    await expect(sceneCanvas).toBeVisible({ timeout: 15_000 });
    await expect
      .poll(async () => {
        const box = await sceneCanvas.boundingBox();
        return box && box.width > 200 && box.height > 200;
      })
      .toBe(true);

    expect(pageErrors).toEqual([]);
  });
});
