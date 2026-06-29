# Phase 5 — 마무리(테스트·E2E·배포) 설계 문서 (경량)

> 상태: 승인됨 (2026-06-29) · 다음 단계: 구현 계획(writing-plans)
> ROADMAP Phase 5: 집중 영역 아님 — 가볍게. 핵심 플로 품질 보강 + 배포 준비.

## 1. 목적과 원칙

- **목적**: 비즈니스 크리티컬 순수 로직 테스트를 채우고, **로그인 핵심 플로를 실제 브라우저 자동 E2E**(Playwright)로 검증하며, 배포 준비를 문서화한다.
- **경량**: YAGNI. E2E는 happy-path 1개, 부하/시각회귀/CI 파이프라인은 범위 외(체크리스트에 언급만).
- Playwright는 **자체 브라우저**(chromium)를 받아 실행 → 그동안 보류된 "수동 브라우저 스모크"의 로그인 부분을 자동 E2E로 대체한다(claude-in-chrome 익스텐션과 무관).

## 2. 범위

### 포함
1. 단위 테스트 보강(`lib/format`, `pension/calc`의 Phase 1 함수).
2. 로그인 happy-path Playwright E2E 1개.
3. `next/image` 적용 여부 점검(N/A 명기) + 미사용 기본 .svg 정리 + 프로덕션 번들 점검.
4. 배포 체크리스트 문서(`docs/DEPLOYMENT.md`).
5. 학습문서 12 + ROADMAP Phase 5 종료.

### 제외
- 다중 사용자 격리·실패 케이스 E2E(후속). 부하/시각회귀 테스트. CI/CD 파이프라인 구성(체크리스트에 언급만).

## 3. 단위 테스트 보강 (Vitest)

- `src/lib/format.test.ts`(신규): `formatKRW`(`28000000 → "28,000,000원"`), `formatPercent`(`16.666 → "+16.67%"`, 음수·0 부호 처리).
- `src/features/pension/calc.test.ts`(확장): `calcReturnRate`(DB형 → undefined, 원금 0 → undefined, 정상 → %), `calcProfit`(적립금-원금), `sumReserve`(합계). 기존 `sumWeights`/`evaluationFromWeight` 테스트는 유지.
- `labels.ts` 는 상수 매핑이라 테스트 생략(YAGNI).

## 4. 로그인 플로우 Playwright E2E

### 도구·설정
- devDependency `@playwright/test` 설치 + `pnpm exec playwright install chromium`(브라우저 바이너리).
- `playwright.config.ts`: `testDir: "e2e"`, chromium 프로젝트, `webServer { command: "pnpm dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 }`. `package.json` 에 `"test:e2e": "playwright test"`.
- `.gitignore` 에 `test-results/`, `playwright-report/`, `/blob-report/`, `.playwright/` 추가.

### 테스트(`e2e/login.spec.ts`, happy path)
1. `/login` 방문 → "PASS 간편인증" 제출 버튼 클릭 → `loginAction` → `/idp/authorize` 로 리다이렉트.
2. authorize 화면에서 김퇴직(기본 라디오) 유지 → "인증하고 동의" 클릭 → `/idp/approve` → 인가코드 → `/auth/callback` → 세션 발급 → `/` 리다이렉트.
3. **단언**: 헤더에 `김퇴직님` 텍스트 노출(세션 신원) + 계좌 카드/총 적립금 영역 렌더(본인 계좌 조회 성공). 금액 정확값은 단언하지 않음(데이터 변동 가능) — 텍스트/요소 존재로 안정적 단언.

### 전제·데이터
- `.env.local` 에 `SESSION_SECRET`·`MOCK_IDP_SECRET` 설정(이미 추가됨). 미설정 시 proxy 가 전부 `/login` 으로 → 테스트 실패로 드러남.
- 실제 클라우드 DB 의 시드된 김퇴직 + 계좌 사용. 로그인은 **읽기 전용**(DB 쓰기 없음) → 공유 DB 변경 없음.

## 5. next/image + 번들 점검

- 현재 앱은 콘텐츠 래스터 이미지가 없다(데이터 대시보드, `<img>`/`next/image` 미사용). `public/` 의 `*.svg` 는 미사용 Next 기본 에셋 → **제거**(경량 정리). next/image 최적화는 **N/A** 로 문서에 명기.
- `pnpm build` 라우트/번들 요약(◐ PPR 라우트, First Load JS)을 배포 문서에 기록.

## 6. 배포 체크리스트 (`docs/DEPLOYMENT.md`)

- **필수 환경변수**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`(공개), `SUPABASE_SERVICE_ROLE_KEY`(서버 전용·노출 금지), `SESSION_SECRET`, `MOCK_IDP_SECRET`(로컬·가상 시크릿, `openssl rand -base64 32`), `APP_BASE_URL`.
- **빌드 게이트**: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- **보안 주의**: RLS 임시정책 `phase2_temp_read_*`(익명 읽기 `using(true)`) 가 남아 있음 — 실제 배포 전 `auth.uid()` 기반으로 교체 필요(슬라이스 3 스트레치). 쓰기/관리자 조회는 `service_role`(서버 전용). role 필수화로 기존 세션은 재로그인 필요.
- **플랫폼**: Vercel 기준(Next 16). CI 파이프라인은 후속(언급만).

## 7. 마무리 산출물

- 학습문서 `docs/learning/12-testing-e2e-deploy.html`: Playwright E2E 구조(webServer 자동기동·실제 OIDC 플로 검증), Vitest vs Playwright 역할, 배포 체크. 08~11 과 연결.
- `docs/learning/index.html` 목차 12 추가.
- `docs/ROADMAP.md` Phase 5 체크 완료 + **로드맵 전체 종료** 요약.
- 최종 게이트: `pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e` + `pnpm build`.

## 8. 테스트 정직성

- 단위 테스트는 자동 PASS 로 검증. Playwright E2E 는 이 환경에서 chromium 다운로드 후 실제 실행 — 실행 결과(통과/실패)를 정직하게 기록한다. 만약 환경 제약(브라우저 다운로드 차단 등)으로 실행 불가하면 BLOCKED 로 드러내고 과장하지 않는다.

## 9. 범위 경계 (YAGNI)

- E2E 1개(로그인 happy-path). 실패·격리·관리자 케이스는 후속.
- 배포는 체크리스트 문서까지. 실제 배포·도메인·CI 구성은 사용자 몫.
