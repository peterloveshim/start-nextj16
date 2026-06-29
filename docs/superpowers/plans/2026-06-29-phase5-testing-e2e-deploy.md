# Phase 5 — 마무리(테스트·E2E·배포) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 비즈니스 크리티컬 순수 로직 단위 테스트를 채우고, 로그인 핵심 플로를 Playwright로 실제 브라우저 자동 E2E 검증하며, 배포 준비를 문서화해 로드맵을 종료한다.

**Architecture:** Vitest로 순수 함수(format·calc) 테스트를 보강하고, `@playwright/test`(자체 chromium)로 `webServer: pnpm dev` 위에서 로그인 happy-path E2E 1개를 돌린다. 콘텐츠 이미지가 없어 `next/image`는 N/A — 미사용 기본 .svg를 정리하고 번들/배포를 문서화한다.

**Tech Stack:** Next.js 16.2.9, Vitest, **@playwright/test**(신규 devDep), TypeScript strict.

## Global Constraints

- **경량/YAGNI**: E2E는 happy-path 1개. 부하/시각회귀/CI 파이프라인은 범위 외(체크리스트 언급만).
- 들여쓰기 2칸, 한글 주석, strict(`any` 금지), 함수 반환 타입 명시.
- 단위 테스트는 순수 함수 대상(`lib/format`·`pension/calc`). E2E는 실제 클라우드 DB의 시드된 김퇴직 + `.env.local` 시크릿(`SESSION_SECRET`·`MOCK_IDP_SECRET`, 이미 설정됨) 사용. 로그인은 읽기 전용(DB 쓰기 없음).
- **정직성**: Playwright는 chromium 다운로드 후 실제 실행 — 결과(통과/실패)를 정직히 기록. 환경 제약으로 실행 불가하면 BLOCKED로 드러내고 과장 금지.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>` 한 줄.
- 검증: `pnpm typecheck && pnpm lint && pnpm test`; E2E는 `pnpm test:e2e`; 빌드 `pnpm build`.

## File Structure

**생성**
- `src/lib/format.test.ts` — formatKRW·formatPercent 테스트.
- `playwright.config.ts` — Playwright 설정(webServer pnpm dev, chromium).
- `e2e/login.spec.ts` — 로그인 happy-path E2E.
- `docs/DEPLOYMENT.md` — 배포 체크리스트.
- `docs/learning/12-testing-e2e-deploy.html` — 학습 문서.

**수정**
- `src/features/pension/calc.test.ts` — calcReturnRate·calcProfit·sumReserve 테스트 추가.
- `package.json` — `@playwright/test` devDep + `test:e2e` 스크립트.
- `.gitignore` — Playwright 산출물.
- `docs/learning/index.html` — 목차 12.
- `docs/ROADMAP.md` — Phase 5 완료 + 로드맵 종료.

**삭제**
- `public/*.svg`(미사용 Next 기본 에셋 — 참조 없을 때만).

---

## Task 1: 단위 테스트 보강 (format · calc)

> 대상 함수는 이미 존재한다 — TDD red-green 이 아니라 기존 로직에 대한 커버리지 테스트다(작성 → 실행 → PASS).

**Files:**
- Create: `src/lib/format.test.ts`
- Modify: `src/features/pension/calc.test.ts`

**Interfaces:**
- Consumes(기존): `formatKRW(value): string`, `formatPercent(value, fractionDigits?): string` from `@/lib/format`; `calcReturnRate(account): number | undefined`, `calcProfit(account): number`, `sumReserve(accounts): number` from `./calc`; `PensionAccount` from `./types`.

- [ ] **Step 1: format 테스트 작성**

Create `src/lib/format.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import { formatKRW, formatPercent } from "./format";

describe("formatKRW", () => {
  it("천단위 콤마 + 원", () => {
    expect(formatKRW(28000000)).toBe("28,000,000원");
  });
  it("0원", () => {
    expect(formatKRW(0)).toBe("0원");
  });
});

describe("formatPercent", () => {
  it("양수는 + 부호, 소수 2자리", () => {
    expect(formatPercent(16.666)).toBe("+16.67%");
  });
  it("음수는 부호 그대로", () => {
    expect(formatPercent(-3.5)).toBe("-3.50%");
  });
  it("0은 부호 없음", () => {
    expect(formatPercent(0)).toBe("0.00%");
  });
});
```

- [ ] **Step 2: calc 테스트 추가**

Modify `src/features/pension/calc.test.ts` — import 줄에 `calcProfit, calcReturnRate, sumReserve` 를 추가하고(기존 `evaluationFromWeight, sumWeights` 유지), `import type { PensionAccount } from "./types";` 를 추가한 뒤 파일 끝에 추가:
```ts
const dcAccount: PensionAccount = {
  id: "a1",
  subscriberId: "s1",
  type: "DC",
  institution: "x",
  accountNumber: "n",
  reserve: 12000000,
  principal: 10000000,
  openedAt: "2020-01-01",
  holdings: [],
};

describe("calcReturnRate", () => {
  it("DC형은 (적립금-원금)/원금*100", () => {
    expect(calcReturnRate(dcAccount)).toBeCloseTo(20);
  });
  it("DB형은 undefined", () => {
    expect(calcReturnRate({ ...dcAccount, type: "DB" })).toBeUndefined();
  });
  it("원금 0이면 undefined", () => {
    expect(calcReturnRate({ ...dcAccount, principal: 0 })).toBeUndefined();
  });
});

describe("calcProfit", () => {
  it("적립금 - 원금", () => {
    expect(calcProfit(dcAccount)).toBe(2000000);
  });
});

describe("sumReserve", () => {
  it("적립금 합계", () => {
    expect(sumReserve([dcAccount, { ...dcAccount, reserve: 3000000 }])).toBe(
      15000000,
    );
  });
  it("빈 배열은 0", () => {
    expect(sumReserve([])).toBe(0);
  });
});
```

- [ ] **Step 3: 통과 확인**

Run: `pnpm test src/lib/format.test.ts src/features/pension/calc.test.ts`
Expected: PASS (format 5 + calc 신규 6 + 기존 calc 4 = 해당 파일들 통과).

- [ ] **Step 4: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/format.test.ts src/features/pension/calc.test.ts
git commit -m "$(cat <<'EOF'
test: add unit tests for format and pension calc functions

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Playwright 로그인 E2E (설치·설정·테스트)

**Files:**
- Modify: `package.json`
- Modify: `.gitignore`
- Modify: `vitest.config.ts` (e2e 제외)
- Create: `playwright.config.ts`
- Create: `e2e/login.spec.ts`

**Interfaces:**
- Produces: `pnpm test:e2e` 명령으로 로그인 happy-path E2E 실행.

> 이 환경에서 chromium 다운로드가 차단되면 BLOCKED 로 보고할 것(우회 금지). UI 텍스트는 실제 컴포넌트 기준: 로그인 버튼 "PASS 간편인증으로 로그인 (가상)", IdP 동의 버튼 "인증하고 동의", 헤더 신원 "{이름}님", 대시보드 "총 적립금".
> ⚠️ **Vitest 충돌 방지(필수)**: Vitest 기본 include 는 `*.spec.ts` 도 수집하므로, e2e 스펙을 제외하지 않으면 `pnpm test` 가 Playwright 파일을 Vitest 로 돌리다 깨진다. Step 4b 에서 `vitest.config.ts` 에 `exclude` 를 추가한다.
> ⚠️ **APP_BASE_URL**: 콜백의 서버-서버 fetch(`/idp/token`)는 `APP_BASE_URL ?? "http://localhost:3000"` 로 자기 자신을 호출한다. webServer 가 :3000 이므로 기본값으로 정상 동작 — `APP_BASE_URL` 을 :3000 이외로 설정하지 말 것.

- [ ] **Step 1: Playwright 설치**

Run:
```bash
pnpm add -D @playwright/test
pnpm exec playwright install chromium
```
Expected: devDependency 추가 + chromium 바이너리 설치. (다운로드 차단 시 BLOCKED 보고.)

- [ ] **Step 2: gitignore 추가**

Modify `.gitignore` — 파일 끝에 추가:
```
# Playwright
/test-results/
/playwright-report/
/blob-report/
/playwright/.cache/
```

- [ ] **Step 3: test:e2e 스크립트**

Modify `package.json` `scripts` — 추가:
```json
    "test:e2e": "playwright test",
```
(기존 스크립트 유지. JSON 콤마 주의.)

- [ ] **Step 4: Playwright 설정**

Create `playwright.config.ts`:
```ts
import { defineConfig, devices } from "@playwright/test";

// 로그인 핵심 플로 E2E. webServer 로 pnpm dev 를 자동 기동하고 chromium 으로 검증.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
```

- [ ] **Step 4b: Vitest 에서 e2e 제외 (충돌 방지)**

Modify `vitest.config.ts` — `defineConfig` import 를 `import { configDefaults, defineConfig } from "vitest/config";` 로 바꾸고, `test` 객체에 `exclude` 를 추가:
```ts
  test: {
    environment: "node",
    globals: true,
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
```
(기존 `resolve.alias` 는 그대로 유지.)

검증: `pnpm test` 의 수집 파일 수가 e2e 파일을 포함하지 않는지 확인(Step 6 실행 후 또는 지금 `pnpm test` 로 Vitest 가 e2e 를 건드리지 않음을 확인).

- [ ] **Step 5: 로그인 E2E 작성**

Create `e2e/login.spec.ts`:
```ts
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
```

- [ ] **Step 6: E2E 실행**

Run: `pnpm test:e2e`
Expected: 1 passed. (서버 자동 기동 후 로그인 플로 통과. 실패 시 trace/리포트로 원인 파악 후 수정 — UI 텍스트 불일치 등.)

- [ ] **Step 7: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS. (`playwright.config.ts`·`e2e/` 가 tsconfig/eslint 대상에 포함되면 통과해야 함. eslint 가 e2e 를 무시하지 않는 한 정상.)

- [ ] **Step 8: Commit**

```bash
git add package.json pnpm-lock.yaml .gitignore vitest.config.ts playwright.config.ts e2e/login.spec.ts
git commit -m "$(cat <<'EOF'
test: add Playwright login happy-path e2e

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: 에셋 정리 (미사용 .svg 제거) + 번들 점검

**Files:**
- Delete: `public/*.svg` (참조 없을 때만)

**Interfaces:** 없음(정리).

- [ ] **Step 1: 참조 여부 확인**

Run: `grep -rn "file.svg\|globe.svg\|next.svg\|vercel.svg\|window.svg\|\.svg" src/`
Expected: 출력 없음(어떤 .svg 도 코드에서 참조하지 않음). 만약 참조되는 파일이 있으면 그 파일은 **삭제하지 말 것**.

- [ ] **Step 2: 미사용 svg 삭제**

참조가 없는 것만 삭제:
```bash
git rm public/file.svg public/globe.svg public/next.svg public/vercel.svg public/window.svg
```
(Step 1 에서 참조된 파일이 있었다면 그 파일은 목록에서 제외.)

- [ ] **Step 3: 빌드 + 번들 요약 캡처**

Run: `pnpm build`
Expected: PASS. 라우트 요약(◐ PPR 라우트들 + First Load JS)을 보고서에 기록(다음 태스크 배포 문서·학습문서에서 인용).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "$(cat <<'EOF'
chore: remove unused default svg assets

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: 배포 체크리스트 (`docs/DEPLOYMENT.md`)

**Files:**
- Create: `docs/DEPLOYMENT.md`

- [ ] **Step 1: 배포 문서 작성**

Create `docs/DEPLOYMENT.md` (한국어). 포함:
- **필수 환경변수** 표:
  - `NEXT_PUBLIC_SUPABASE_URL`(공개), `NEXT_PUBLIC_SUPABASE_ANON_KEY`(공개, RLS 보호)
  - `SUPABASE_SERVICE_ROLE_KEY`(⚠️ 서버 전용, 클라이언트 노출 금지)
  - `SESSION_SECRET`, `MOCK_IDP_SECRET`(로컬·가상 시크릿, `openssl rand -base64 32`)
  - `APP_BASE_URL`(서버-서버 fetch 베이스, 기본 `http://localhost:3000`)
- **빌드/검증 게이트**: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. E2E: `pnpm test:e2e`(로컬·시크릿 필요).
- **보안 주의(배포 전 필독)**:
  - RLS 임시정책 `phase2_temp_read_*`(익명 읽기 `using(true)`)가 남아 있음 → 프로덕션 전 `auth.uid()` 기반으로 교체 필요(슬라이스 3 스트레치 범위 외).
  - 쓰기/관리자 조회는 `service_role`(서버 전용).
  - 세션 클레임에 role 필수(fail-closed) → 슬라이스 1/2 발급 세션은 재로그인 필요.
  - Mock IdP·CI/DI·실명확인은 전부 가상(학습용). 실서비스 전 실연동 필요.
- **플랫폼**: Vercel(Next 16) 기준. 환경변수 등록 → `pnpm build`. CI 파이프라인(GitHub Actions로 게이트 자동화)은 후속(언급만).

- [ ] **Step 2: 검증**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS(문서 변경).

- [ ] **Step 3: Commit**

```bash
git add docs/DEPLOYMENT.md
git commit -m "$(cat <<'EOF'
docs: add deployment checklist

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: 학습문서 12 + 목차 + ROADMAP 종료 + 최종 게이트

**Files:**
- Create: `docs/learning/12-testing-e2e-deploy.html`
- Modify: `docs/learning/index.html`
- Modify: `docs/ROADMAP.md`

- [ ] **Step 1: 학습문서 12 작성**

Create `docs/learning/12-testing-e2e-deploy.html` — 기존 `docs/learning/11-authz-rls-rbac-session.html` 와 동일 스타일/CSS(`assets/style.css`). 포함:
- **Vitest vs Playwright 역할 분담**: 순수 로직(계산·검증·JWT)은 Vitest 단위, 핵심 유저 플로(로그인)는 Playwright E2E. 피라미드 관점.
- **Playwright 구조**: `webServer` 가 `pnpm dev` 자동 기동, `baseURL`, chromium 프로젝트. `e2e/login.spec.ts` 가 /login→IdP 동의(김퇴직)→콜백→대시보드 전 구간을 실제 브라우저로 검증 — 그동안 "수동 스모크"였던 로그인 플로를 자동화.
- **무엇을 단언하나**: 신원("김퇴직님")·본인 계좌 요약 존재. 금액 정확값은 단언하지 않음(데이터 변동) — 안정적 셀렉터/텍스트 단언.
- **배포 체크 요약**: env 분리(공개/서버전용), RLS 임시정책·service_role 주의, role 재로그인. `docs/DEPLOYMENT.md` 링크.
- 08(로그인)·10(서버액션)·11(인가) 연결.

- [ ] **Step 2: 목차 12 추가**

Modify `docs/learning/index.html` — `11` 뒤에 `12-testing-e2e-deploy.html`(제목 "테스트·E2E·배포 — Vitest·Playwright") 동일 마크업, 완료 표기.

- [ ] **Step 3: ROADMAP Phase 5 종료 + 로드맵 종료**

Modify `docs/ROADMAP.md`:
- Phase 5 체크리스트 전부 `[x]`(단위 테스트, 로그인 Playwright E2E, next/image[N/A 명기]+번들, 배포 체크리스트, typecheck/lint).
- "✅ Phase 5 완료" 요약 블록(슬라이스 형식): 단위 테스트 보강(format·calc), Playwright 로그인 E2E(실행 결과 정직 기록), 에셋 정리, `docs/DEPLOYMENT.md`, 학습문서 12. next/image 는 N/A(콘텐츠 이미지 없음) 명기.
- "진행 현황": 완료 += Phase 5 → **전체 로드맵 종료**. 현재 위치 = 완료(후속 후보: RLS auth.uid 스트레치·CI 파이프라인·실연동).
- **정직성**: Vitest 총계(출력 확인값, 약 58)·Playwright E2E 결과·자동 게이트 통과를 정직히. E2E 가 환경 제약으로 미실행이면 그 사실을 명시.

- [ ] **Step 4: 최종 전체 게이트**

Run: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
Expected: 모두 PASS. (E2E `pnpm test:e2e` 는 Task 2 에서 실행됨 — 여기서 재실행은 선택.)

- [ ] **Step 5: Commit**

```bash
git add docs/learning/12-testing-e2e-deploy.html docs/learning/index.html docs/ROADMAP.md
git commit -m "$(cat <<'EOF'
docs: add learning doc 12 and close out the roadmap (Phase 5)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Self-Review (작성자 체크 완료)

- **Spec coverage**: §3 단위테스트(format·calc) = Task1. §4 Playwright E2E(설치·config·login.spec) = Task2. §5 next/image N/A·svg 제거·번들 = Task3. §6 DEPLOYMENT.md = Task4. §7 학습문서12·목차·ROADMAP종료·최종게이트 = Task5. §8 정직성(E2E 실행 결과·BLOCKED) = Task2/5 에 명시.
- **Placeholder scan**: 모든 코드/테스트 스텝 실제 코드 포함. 문서 태스크는 포함 항목 구체 명시.
- **Type consistency**: format/calc 시그니처는 기존 코드와 일치(읽어서 확인). `PensionAccount` 픽스처 필드(id·subscriberId·type·institution·accountNumber·reserve·principal·openedAt·holdings) = types.ts 정의와 일치. E2E UI 텍스트(버튼·신원·총 적립금)는 실제 컴포넌트 문자열과 일치.
- **결정 근거**: E2E webServer=pnpm dev(빠른 기동, reuseExistingServer). 금액 미단언(데이터 변동). next/image N/A(이미지 없음). 단위테스트는 기존 함수 커버리지(red 단계 없음, 명시).
- **리스크**: chromium 다운로드 차단 가능 → Task2 에서 BLOCKED 처리 명시. E2E 가 실제 클라우드 DB·.env.local 시크릿 의존 → 미설정 시 /login 루프로 실패가 드러남(전제 명시).
