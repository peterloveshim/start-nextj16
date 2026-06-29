import { expect, test } from "@playwright/test";

// 간편인증(가상) 로그인 happy-path: /login → IdP 동의(김퇴직) → 본인 대시보드.
test("PASS 간편인증으로 로그인하면 본인 대시보드가 보인다", async ({ page }) => {
  // 1. 로그인 화면 → PASS 간편인증 개시
  await page.goto("/login");
  await page.getByRole("button", { name: /PASS 간편인증/ }).click();

  // 2. IdP 승인 화면(김퇴직 기본 선택) → 동의
  await expect(page).toHaveURL(/\/idp\/authorize/);
  await page.getByRole("button", { name: "인증하고 동의" }).click();

  // 3. 콜백 → 세션 발급 → 대시보드. 헤더 신원 + 본인 계좌 요약 확인.
  await expect(page).toHaveURL("/");
  await expect(page.getByText("김퇴직님")).toBeVisible();
  await expect(page.getByText("총 적립금")).toBeVisible();
});
