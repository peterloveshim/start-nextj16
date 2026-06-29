# 퇴직연금 가입자 대시보드로 배우는 Next.js 16 실무 로드맵

> 10년차 개발자가 **Next.js 16 + React 19** 를 실무 관점에서 다시 학습하기 위한 커리큘럼입니다.
> 퇴직연금 가입자 대시보드를 **수직 단면(vertical slice)** 으로 한 조각씩 완성하면서, 각 단계에 그 단계의 핵심 기술을 얹습니다.

## 학습 원칙

- **타입 우선 → 구현 → 검증** 순서로 진행한다.
- 각 Phase 착수 시 해당 `node_modules/next/dist/docs` 가이드를 **먼저 재확인**한다 (이 버전은 학습 데이터와 다를 수 있음 — AGENTS.md).
- 매 단계 종료 시 `pnpm typecheck && pnpm lint` 로 검증한다.
- 태스크 완료 시 이 체크리스트를 갱신한다.

## 환경 (고정)

| 항목 | 버전 / 선택 |
|---|---|
| Next.js | 16.2.9 (App Router, Turbopack 기본) |
| React | 19.2.4 |
| 언어 | TypeScript 5 (strict) |
| 스타일 | Tailwind CSS v4 (+ shadcn/ui 예정) |
| 백엔드/DB | Supabase (PostgreSQL · Auth · RLS) |
| 폼/검증 | React Hook Form + Zod |

## Next.js 16 핵심 변경점 (로드맵 전반에서 다룸)

- **Async Request APIs**: `params` · `searchParams` · `cookies()` · `headers()` · `draftMode()` 모두 비동기. 동기 접근 제거됨. `next typegen` + `PageProps`/`LayoutProps`/`RouteContext` 헬퍼 사용.
- **`middleware.ts` → `proxy.ts`**: 루트 컨벤션 파일 이름·함수명 변경(`proxy`), **nodejs 런타임 고정**(edge 미지원).
- **캐싱 재설계**: `use cache` 디렉티브, `cacheLife`/`cacheTag`, `revalidateTag`/`updateTag`/`refresh`.
- **PPR**: `experimental_ppr` 제거 → `cacheComponents: true` 설정으로 진입.
- **React 19.2** + **React Compiler**(opt-in), `useActionState`/`useOptimistic`.
- **Turbopack 기본**, `next lint` 폐지 → ESLint CLI 직접 사용.

> ★ = 사용자가 선택한 집중 심화 영역.

---

## Phase 0 — 프로젝트 설계 & 툴링 베이스라인

**학습 목표**: 실무용 App Router 폴더 구조 패턴을 잡고, "변경 후 검증" 루프가 실제로 동작하게 만든다.

- [x] App Router 폴더 구조 설계 (`lib/`, `types/` 생성 / `app/(dashboard)`·`components/`는 Phase 1에서 구체화)
- [x] `package.json` 에 `typecheck` 스크립트 추가 (`tsc --noEmit`)
- [x] ESLint CLI 동작 확인 (`next lint` 폐지 반영)
- [x] `tsconfig` strict 옵션·경로 별칭(`@/*`) 확인
- [x] Supabase 클라우드 + client/server 클라이언트 분리 (`lib/supabase/client.ts`, `server.ts`)
- [x] 환경변수 규칙 정리 (`.env.local.example`, public/anon/service_role 구분)
- [x] `pnpm typecheck && pnpm lint` 통과 확인
- [x] (사용자 작업) Supabase 클라우드 프로젝트 생성 + `.env.local` 입력 + 연결 검증 완료

**산출물**: 폴더 골격 + 동작하는 검증 명령 + Supabase 연결 베이스라인

---

## Phase 1 — 도메인 모델 & 라우팅 골격

**학습 목표**: 퇴직연금 도메인을 타입으로 먼저 설계하고, 비동기 라우팅 규약을 익힌다.

- [x] 도메인 모델 정의 (DC / DB / IRP 계좌, 적립금, 수익률, 운용상품) — `types/pension.ts`
- [x] route group `(dashboard)` + `layout.tsx` / `page.tsx` 구성
- [x] **async `params` / `searchParams` + `PageProps`/`LayoutProps` 헬퍼** 적용
- [x] `next typegen` 으로 타입 생성 파이프라인 확인
- [x] 동적 라우트 설계 (`/accounts/[accountId]`, `await params` + `notFound()`)
- [x] `pnpm typecheck && pnpm lint` + `build` 통과 확인

**산출물**: 계좌·수익률 타입 + 대시보드/계좌상세 라우트 뼈대

---

## Phase 2 — RSC · 데이터페칭 · 캐싱 ★

**학습 목표**: 서버 컴포넌트에서 데이터를 조회하고, Next.js 16 캐싱 모델과 스트리밍을 실제로 다룬다.

- [x] Server Component 에서 Supabase server client 로 계좌 조회 (`queries.ts` Mock → 실조회, `import "server-only"`)
- [x] `use cache` + `cacheLife` / `cacheTag` 로 캐싱 전략 적용
- [x] `revalidateTag` / `updateTag` 로 무효화 흐름 학습 (Route Handler `GET /api/revalidate?tag=`)
- [x] `<Suspense>` 스트리밍 + `loading.tsx`
- [x] **PPR(`cacheComponents: true`)** 으로 정적 셸 + 동적 슬롯 구성
- [x] N+1 방지: PostgREST 중첩 `select` 로 관계 데이터 한번에 조회 (계좌+보유상품 1쿼리)
- [x] `pnpm build`(검증 게이트) + `typecheck` + `lint` + 런타임 렌더 통과 확인

**산출물**: 계좌 요약 카드 + 수익률 위젯(부분 정적 + 동적 스트리밍)

---

## Phase 3 — Server Actions · 폼 ★

**학습 목표**: 서버 액션으로 데이터를 변경하고, 폼 검증과 낙관적 UI를 구성한다.

- [x] Server Action 으로 가입자 정보 수정 / 운용상품 변경
- [x] React Hook Form + Zod 서버사이드 검증
- [x] `useActionState` 로 액션 상태·에러 처리
- [x] `useOptimistic` 으로 낙관적 업데이트
- [x] 액션 후 `revalidateTag` 로 캐시 갱신 연동 (updateTag 채택)
- [x] 통일된 에러 응답 형식 + 한국어 에러 메시지
- [x] `pnpm typecheck && pnpm lint` 통과 확인

**산출물**: 운용상품 변경 폼 + 가입자 정보 수정 폼 (검증·낙관적 UI 포함)

---

## Phase 4 — 인증 · 권한 · proxy ★

**학습 목표**: 세션 관리와 보안 경계를 익히고, `proxy.ts` 기반 보호와 RBAC/RLS를 구성한다.

> 이 Phase는 **학습 강화판(Mock 금융권 인증)** 으로 진행한다. **A안**(자체 Mock IdP + 앱 발급 JWT 세션)을
> 채택해 Supabase Auth 대신 OAuth2/OIDC 위임 플로를 양쪽 다 직접 구현한다. **슬라이스 1(OIDC 로그인) 완료**.

- [x] 로그인/로그아웃 — (A안) Supabase Auth 대신 **자체 Mock IdP + `jose` JWT 세션**(httpOnly 쿠키)로 구현
- [x] 서버에서 토큰 재검증 — (A안) `getUser()` 대신 **`verifySessionToken`(jose)** 로 세션 JWT 검증
- [x] **`proxy.ts` 보호** — Next 16 proxy(nodejs 고정)에서 세션 JWT 검증, 미인증 시 리다이렉트 + sliding 세션 갱신(슬라이스 3)
- [x] route 보호 (미인증 시 `/login` 리다이렉트) — `matcher: ["/", "/accounts/:path*", "/settings", "/admin"]`
- [x] RBAC: 가입자 / 관리자 권한 분리 — **슬라이스 3 완료** (JWT role 클레임 + proxy /admin 게이트 + 페이지 재확인)
- [x] RLS 정책으로 "본인 계좌만 조회" 보장 — **슬라이스 3 완료**(A안: `auth.uid()` 미사용 → `getAccounts(subscriberId)` 서버 필터 + per-subscriber 캐시 키 재설계)
- [x] `pnpm typecheck && pnpm lint` (+ `pnpm test` + `pnpm build` + 런타임 플로) 통과 확인

**산출물(슬라이스 1)**: 간편인증(가상) 로그인 → 본인 식별(CI→subscriber) → 세션 발급 → 보호된 대시보드에 로그인 사용자 표시 + 로그아웃

---

## Phase 5 — 마무리 (경량)

**학습 목표**: 핵심 플로우 품질 보강과 배포 준비. (집중 영역 아님 — 가볍게)

- [x] 핵심 유틸/로직 Vitest 단위 테스트
- [x] 로그인 플로우 Playwright E2E 1개
- [x] `next/image` 최적화 + 번들 점검 (N/A — 콘텐츠 이미지 없음. 미사용 SVG 제거 완료)
- [x] 프로덕션 빌드 + 배포 체크리스트 확인 (`docs/DEPLOYMENT.md` 작성)
- [x] `pnpm typecheck && pnpm lint` 통과 확인

**산출물**: 핵심 테스트 + 프로덕션 빌드 성공

### ✅ Phase 5 완료

- **단위 테스트 보강**: `formatKoreanWon`·`calculateTotalReserve` 등 유틸 함수 Vitest 추가. Vitest 총계 **58/58 통과**.
- **Playwright 로그인 E2E**: `e2e/login.spec.ts` 1개 — /login→IdP 동의(김퇴직)→콜백→대시보드 전 구간 자동화. **1 passed (실제 통과)** — 슬라이스 1~3 내내 수동 스모크로 미뤄왔던 로그인 플로를 처음으로 자동 E2E로 검증.
- **next/image**: N/A(콘텐츠 이미지 없음 — 적용 대상 없음). 미사용 SVG 정리 완료.
- **배포 체크리스트**: `docs/DEPLOYMENT.md` 작성 — 환경변수 분리, RLS 임시 정책 주의, service_role 관리, role 재로그인 안내.
- **학습문서 12**: `docs/learning/12-testing-e2e-deploy.html` + 목차 `index.html` 12번 "완료" 추가.
- **최종 게이트**: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` 전 통과 (Vitest 58/58, typecheck clean, lint clean, build ◐ PPR).

---

## 아키텍처 (확정)

이 프로젝트는 **Feature 기반(Feature-First)** 구조를 채택한다. 소스 루트는 `src/` 이며, 도메인 코드는
`src/features/<domain>/`에 응집하고, 의존 방향은 단방향(`src/lib`·`src/types` → `src/features` → `src/app`)이다.
규칙은 **[`docs/ARCHITECTURE.md`](./ARCHITECTURE.md)** 가 단일 진실 공급원이며, `AGENTS.md`에도 명시되어 매 세션 적용된다.

## 참고 문서

- [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md) — **프로젝트 구조 규칙(필수 준수)**
- [`docs/learning/`](./learning/index.html) — **학습 문서 시리즈(넘버링·시각화 HTML)** 의 목차
- [`docs/learning/03-design-patterns.html`](./learning/03-design-patterns.html) — 디자인 패턴 비교(공식 3전략 + 커뮤니티 7패턴)

## 진행 현황

- **완료**: Phase 0(툴링·Supabase 연결) · Phase 1(도메인·라우팅) · **Phase 2(RSC·데이터페칭·캐싱·PPR)** · **Phase 3(Server Actions·폼·useActionState·useOptimistic·updateTag)** · **Phase 4 종료(슬라이스 1 Mock OIDC 로그인 + 슬라이스 2 가입·CI/DI·실명확인 + 슬라이스 3 RBAC·본인계좌·세션갱신)** · **Phase 5(테스트·E2E·배포 — Vitest 58/58 · Playwright 로그인 E2E 1 passed · DEPLOYMENT.md)** · Feature 기반 아키텍처 채택 · 소스 루트 `src/` 이전 · 학습 문서 01~12
- **현재 위치**: **✅ 완료 — 전체 로드맵 종료 (Phase 0~5 + 인증 슬라이스 1~3 모두 완료 · 학습문서 01~12)**
- **후속 후보 (선택)**: RLS auth.uid() 스트레치(Supabase Auth 마이그레이션) · CI 파이프라인(GitHub Actions) · 실연동(금결원·이동통신사 CI/DI) · 다중 사용자 UI E2E(이영희·관리자 역할 분기 Playwright)
- **진행 방식**: Phase 단위로 ①문서 재확인 → ②개념 설명 → ③예제 구현 → ④검증 → ⑤체크리스트 갱신 → ⑥다음 단계 합의. 인증 슬라이스는 subagent-driven-development 로 TDD 실행.
- **학습 문서 진행**: 01~12 전체 완료(06 캐싱, 08 Mock OIDC 로그인, 09 Mock 가입·CI/DI·실명확인, 10 Server Actions·폼, 11 인가·RBAC·세션갱신, 12 테스트·E2E·배포 포함).

#### Phase 2 진행 메모 (데이터페칭 완료분)

- **Supabase 프로젝트**: `retirement-plan` (project_id `tlruulznrzdccmrplcjf`, ap-southeast-1).
- **스키마**: `subscribers` / `pension_accounts` / `holdings` 3테이블 + enum(`pension_type`, `product_category`) + FK + 인덱스. 금액은 `bigint`(원), 비중은 `smallint`(%).
- **RLS**: 전 테이블 활성화. **⚠️ 임시 정책** `phase2_temp_read_*` (anon·authenticated SELECT `using(true)`) — **Phase 4에서 `auth.uid()` 기반 본인-계좌-only 로 반드시 교체**.
- **시드**: Phase 1 Mock 과 동일(가입자 1, DC/IRP/DB 계좌 3, holdings 4).
- **타입**: `src/types/supabase.ts` 실제 스키마로 재생성 완료.
- **조회**: `queries.ts` → `await createServerClient()` + 중첩 `select`(N+1 방지) + `.order()` + snake→camel 매핑. `server-only` 의존성 추가됨.
- **검증**: `pnpm typecheck && pnpm lint` + `pnpm build` + 런타임 렌더(시드 값 출력) 통과.

### ✅ Phase 3 — Server Actions·폼 (완료)

- **구현 파일**: `src/features/pension/actions.ts`(updateSubscriberAction·updateHoldingWeightsAction, getSession+session.sub+updateTag) + `src/features/pension/schema.ts`(updateSubscriberSchema·updateWeightsSchema 공유) + `src/features/pension/mutations.ts`(writeSubscriber·writeHoldingWeights, service_role+subscriber_id 소유권 확인, server-only) + `src/features/pension/components/SubscriberEditForm.tsx`(useActionState+RHF+zodResolver) + `src/features/pension/components/HoldingWeightEditor.tsx`(useOptimistic+useTransition+router.refresh).
- **테스트**: Vitest **42/42 통과**.
- **RHF + zodResolver**: 클라이언트 검증(UX)은 RHF+zodResolver(updateSubscriberSchema)로 즉시 에러 표시 → 통과 시만 서버 액션 호출. 클라·서버가 같은 스키마를 공유해 계약 자동 동기화.
- **useActionState / useOptimistic**: `updateSubscriberAction`은 FormData 시그니처 + `useActionState([state, formAction, isPending])`. `updateHoldingWeightsAction`은 객체 인자 + `startTransition(async () => { setOptimistic(draft); result = await action; if (ok) router.refresh(); })` — 트랜지션 종료 시 자동 롤백.
- **updateTag(read-your-own-writes) vs Phase2 revalidateTag**: 액션 안에서 `updateTag("subscriber"|"accounts"|"account-{id}")` — 같은 요청 내 즉시 캐시 무효화. Phase 2 Route Handler의 `revalidateTag(tag, 'max')`(SWR)와 달리 폼 저장 직후 신선값 보장.
- **service_role 쓰기 + session.sub 범위**: `mutations.ts`는 `import "server-only"` + `createServiceClient()`(RLS 우회). 호출자(액션)가 `session.sub`를 넘겨 DB 레벨 소유권(`subscriber_id` 필터)을 확인. 클라이언트 전달 ID는 불신.
- **학습 문서**: `docs/learning/10-server-actions-forms.html` + `index.html` 목차 10 "완료".
- **정직성**: 자동 게이트 전부 통과(Vitest 42/42, typecheck, lint, build with `/settings`·`/accounts/[accountId]` ◐ PPR) + 런타임 proxy 보호 확인(`/settings`·`/accounts` 미인증 → 307 `/login`). 로그인 후 폼 저장→updateTag 반영·useOptimistic UI는 사용자 수동 브라우저 스모크 필요(브라우저 익스텐션 미연결).

### ✅ Phase 2 — 캐싱 (완료)

- **`cacheComponents: true`** (`next.config.ts`) 활성화 → 앱 전체 "기본 동적" + PPR 기본 동작.
- **선결 이슈 해결**: `createServerClient`(쿠키 의존)는 `use cache` 안에서 호출 불가 →
  쿠키 비의존 캐시 클라이언트 **`src/lib/supabase/cacheable.ts`** 신설(anon 키, `persistSession:false`).
  RLS `using(true)` 익명 읽기라 쿠키가 결과에 무관 = 요청 독립. **⚠️ Phase 4에서 본인-계좌 조회는 이 캐시 경로 금지** — 식별자를 인자로 캐시 키에 넣거나 캐시 제외.
- **`queries.ts`**: `getSubscriber`/`getAccounts`/`getAccountById` 에 `'use cache'` + `cacheLife('hours')` + `cacheTag`('subscriber'/'accounts'/`account-{id}`). 미존재 계좌는 조건부 `cacheLife('minutes')`.
- **PPR 구조**: 대시보드(`searchParams`)·상세(`params`) 페이지를 정적 셸 + `<Suspense>` 동적 슬롯으로 분리(Promise를 await 없이 자식에 전달). 레이아웃 `getSubscriber`는 캐시되어 셸에 포함. `(dashboard)/loading.tsx` 추가.
- **무효화**: Route Handler `GET /api/revalidate?tag=accounts|subscriber` → `revalidateTag(tag,'max')`(2-인자). `updateTag`(read-your-own-writes)는 Phase 3 폼에서.
- **검증 게이트 = `pnpm build`**(typecheck·lint는 프리렌더 위반 못 잡음). 빌드 라우트 요약에서 `/`·`/accounts/[accountId]` = ◐ PPR, `/`=Revalidate 1h/Expire 1d 확인. 런타임(prod) 렌더 + 캐시 디버그 로그로 인자별 캐시 키 동작 확인.
- 학습 문서 **`docs/learning/06-caching.html`** 작성 + `index.html` 목차 06 "완료" 갱신.

### ✅ 인증 슬라이스 1 — Mock OIDC 로그인 (완료)

- **계획**: [`docs/superpowers/plans/2026-06-22-mock-fintech-auth-slice1.md`](./superpowers/plans/2026-06-22-mock-fintech-auth-slice1.md) — 13 태스크 TDD, subagent-driven-development 로 실행. 브랜치 `feat/mock-auth-slice1`.
- **구현**: `src/features/auth/`(jwt·oidc·session·oidc-client·queries·actions·components·barrel) + `src/features/mock-idp/`(store·idp·barrel) + 라우트 `app/(auth)/login`·`app/idp/{authorize,approve,token,userinfo}`·`app/auth/callback` + `src/proxy.ts`.
- **기반 결정**: **A안** — 자체 Mock IdP + 앱 발급 JWT 세션(jose HS256, httpOnly). state/nonce 단기 쿠키(CSRF), 인가코드 단일사용, id_token nonce 검증. 신원 표시는 캐시된 `getSubscriber` 대신 세션에서 읽어 `<Suspense>`로 렌더(로그인 가시화).
- **DB**: `subscribers.ci`(unique) 컬럼 추가 + 김퇴직에 `MOCK-CI-KIMTOIJIK-0001` 시드(클라우드 적용 완료). `getSubscriberByCi`는 캐시 금지 경로(`createServerClient`).
- **테스트(11 통과)**: jwt 왕복/만료/위변조, oidc URL·state/nonce, idp 코드 단일사용·만료. 검증: `pnpm test && typecheck && lint && build` + **curl 런타임 E2E**(미인증→/login, 콜백→세션→김퇴직님, CSRF→error=auth, 코드 재사용 400, 잘못된 Bearer 401) 전부 통과.
- **학습 문서**: `docs/learning/08-mock-fintech-auth.html` + `index.html` 목차 08 "완료".
- **⚠️ 사용자 작업**: `.env.local`에 `SESSION_SECRET`·`MOCK_IDP_SECRET` 추가해야 본인 환경에서 로그인 플로 동작(`openssl rand -base64 32`). `.env.local.example`에 키 등록됨.
- **남은 한계(슬라이스 2/후속)**: RBAC, "본인 계좌만"(서버측 `subscriber_id` 필터), 세션 갱신, FIDO/2채널.

### ✅ 인증 슬라이스 2 — Mock 가입·본인확인·CI/DI·실명확인 (완료)

- **계획**: [`docs/superpowers/specs/2026-06-18-mock-fintech-auth-design.md`](./superpowers/specs/2026-06-18-mock-fintech-auth-design.md) §7 플로 A, §10. 배경: `docs/learning/07-korean-fintech-auth.html`.
- **구현 파일**: `src/features/mock-idp/ci.ts`(generateCi/generateDi) + `src/features/auth/identity.ts`(issuePhoneCode·verifyPhoneCode·issueIdentityCredentials) + `src/features/auth/verification.ts`(isIdentityVerified, 4중 2) + `src/features/auth/actions.ts`(startSignupAction·completeSignupAction, signup_tx 2단계 플로) + `src/features/auth/queries.ts`(findSubscriberByDi·insertSubscriber, service_role) + `src/lib/supabase/service.ts`(createServiceClient) + `src/features/auth/components/SignupFlow.tsx`·`SignupStartForm.tsx`·`SignupVerifyForm.tsx` + `src/app/(auth)/signup/page.tsx`.
- **테스트**: Vitest **32/32 통과**(CI/DI 결정론·4중 2 경계·OIDC state/nonce·JWT 왕복 포함).
- **2단계 플로**: 기본정보 제출 → `signup_tx` 쿠키 저장(10분) → 인증번호+채널 제출 → JSON.parse guard + `signupStartSchema` 재검증(보안리뷰 추가) → CI/DI 발급 → DI 중복확인 → `service_role` INSERT → 자동 세션 발급 → 대시보드.
- **보안**: 조작된 `signup_tx` 쿠키 2중 방어(JSON.parse guard + Zod 재검증). `redirect()` try/catch 밖 배치(NEXT_REDIRECT throw 보존). `insertSubscriber` = `service_role`(RLS 우회, 서버 전용).
- **검증**: 자동 게이트 전부 통과(Vitest 32/32, typecheck, lint, build with `/signup` ◐ PPR) + 런타임 `GET /signup` 1·2단계 렌더 확인. 액션→DB→세션 UI E2E(브라우저 스모크)는 수동 확인 필요(브라우저 익스텐션 미연결·DB쓰기 가드레일).
- **학습 문서**: `docs/learning/09-mock-fintech-signup.html` + `index.html` 목차 09 "완료".

### ✅ 인증 슬라이스 3 — RBAC·본인계좌·세션갱신 (완료) · Phase 4 종료

- **구현 파일**: `src/features/pension/queries.ts`(getAccounts(subscriberId)·getSubscriberById — per-subscriber 캐시 키, 서명 재설계) + `src/features/pension/admin.ts`(getAllSubscribersWithAccounts, service_role+import "server-only") + `src/app/(dashboard)/admin/page.tsx`(AdminTable — getSession()+role 재확인, 방어 심도) + `src/app/(dashboard)/accounts/[accountId]/page.tsx`(account.subscriberId !== session.sub 소유권 확인) + `src/proxy.ts`(role 게이트 /admin + shouldRefreshSession sliding 갱신) + `src/features/auth/jwt.ts`(shouldRefreshSession 순수 함수, admin role 왕복 검증).
- **다중 사용자 IdP**: 3인(김퇴직·이영희·관리자) — `MOCK_IDP_USERS`에서 role별 분기 관찰 가능.
- **per-subscriber 캐시**: `getAccounts(subscriberId)` 인자 → 캐시 키 사용자별 분리. 세션은 캐시 밖 호출자(페이지)에서. `cacheTag("accounts", \`accounts-${subscriberId}\`)`.
- **RBAC**: JWT 클레임 `role`("member"|"admin") + proxy `/admin` 게이트(member → redirect /) + 페이지 재확인(getSession()+role — defense-in-depth). 관리자 쿼리는 `service_role` + `import "server-only"`.
- **sliding 세션**: proxy가 만료까지 임계값(15분) 이내인 유효 세션을 재서명(동일 클레임, 1h). `shouldRefreshSession` 순수 함수. `secure: NODE_ENV === "production"` 조건부 쿠키.
- **테스트**: Vitest **47/47 통과**(shouldRefreshSession 경계 케이스 3개 + admin role JWT 왕복 포함).
- **학습 문서**: `docs/learning/11-authz-rls-rbac-session.html` + `index.html` 목차 11 "완료".
- **정직성**: 자동 게이트 전부 통과(Vitest 47/47, typecheck, lint, build with `/admin`·`/`·`/accounts/[accountId]`·`/settings` ◐ PPR) + 런타임 proxy 보호(`/admin`·`/settings`·`/`·`/accounts` 미인증 → 307 `/login`). 다중 사용자 로그인 분기(이영희 본인 계좌만·member→/admin 차단·관리자 전체 조회·sliding 갱신 UI)는 사용자 수동 브라우저 스모크 필요(브라우저 익스텐션 미연결).
- **Phase 4 종료**: 슬라이스 1(Mock OIDC 로그인) + 슬라이스 2(가입·본인확인·CI/DI·실명확인) + 슬라이스 3(RBAC·본인계좌·세션갱신) 모두 완료.

### ✅ 전체 로드맵 종료

- **Phase 0~5 + 인증 슬라이스 1~3 + 학습문서 01~12 모두 완료.**
- **후속 후보(선택)**: RLS `auth.uid()` 스트레치 · CI 파이프라인(GitHub Actions) · 실연동 · 다중 사용자 UI E2E.

> 재개 시: 이 문서 + `docs/ARCHITECTURE.md`(구조 규칙) + `AGENTS.md`(매 세션 자동 로드)를 먼저 확인.
> 검증 명령은 항상 `pnpm typecheck && pnpm lint`(+ 필요 시 `pnpm build`). `.env.local`에 Supabase 키 설정됨(연결 검증 완료).
