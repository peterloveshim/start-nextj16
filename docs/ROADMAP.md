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

- [ ] Server Action 으로 가입자 정보 수정 / 운용상품 변경
- [ ] React Hook Form + Zod 서버사이드 검증
- [ ] `useActionState` 로 액션 상태·에러 처리
- [ ] `useOptimistic` 으로 낙관적 업데이트
- [ ] 액션 후 `revalidateTag` 로 캐시 갱신 연동
- [ ] 통일된 에러 응답 형식 + 한국어 에러 메시지
- [ ] `pnpm typecheck && pnpm lint` 통과 확인

**산출물**: 운용상품 변경 폼 + 가입자 정보 수정 폼 (검증·낙관적 UI 포함)

---

## Phase 4 — 인증 · 권한 · proxy ★

**학습 목표**: 세션 관리와 보안 경계를 익히고, `proxy.ts` 기반 보호와 RBAC/RLS를 구성한다.

> 이 Phase는 **학습 강화판(Mock 금융권 인증)** 으로 진행한다. **A안**(자체 Mock IdP + 앱 발급 JWT 세션)을
> 채택해 Supabase Auth 대신 OAuth2/OIDC 위임 플로를 양쪽 다 직접 구현한다. **슬라이스 1(OIDC 로그인) 완료**.

- [x] 로그인/로그아웃 — (A안) Supabase Auth 대신 **자체 Mock IdP + `jose` JWT 세션**(httpOnly 쿠키)로 구현
- [x] 서버에서 토큰 재검증 — (A안) `getUser()` 대신 **`verifySessionToken`(jose)** 로 세션 JWT 검증
- [x] **`proxy.ts` 보호** — Next 16 proxy(nodejs 고정)에서 세션 JWT 검증, 미인증 시 리다이렉트 (세션 *갱신*은 후속)
- [x] route 보호 (미인증 시 `/login` 리다이렉트) — `matcher: ["/", "/accounts/:path*"]`
- [ ] RBAC: 가입자 / 관리자 권한 분리 — **슬라이스 2/후속**
- [ ] RLS 정책으로 "본인 계좌만 조회" 보장 — **슬라이스 2**(A안은 `auth.uid()` 미사용 → 서버측 `subscriber_id` 필터로 시뮬)
- [x] `pnpm typecheck && pnpm lint` (+ `pnpm test` + `pnpm build` + 런타임 플로) 통과 확인

**산출물(슬라이스 1)**: 간편인증(가상) 로그인 → 본인 식별(CI→subscriber) → 세션 발급 → 보호된 대시보드에 로그인 사용자 표시 + 로그아웃

---

## Phase 5 — 마무리 (경량)

**학습 목표**: 핵심 플로우 품질 보강과 배포 준비. (집중 영역 아님 — 가볍게)

- [ ] 핵심 유틸/로직 Vitest 단위 테스트
- [ ] 로그인 플로우 Playwright E2E 1개
- [ ] `next/image` 최적화 + 번들 점검
- [ ] 프로덕션 빌드 + 배포 체크리스트 확인
- [ ] `pnpm typecheck && pnpm lint` 통과 확인

**산출물**: 핵심 테스트 + 프로덕션 빌드 성공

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

- **완료**: Phase 0(툴링·Supabase 연결) · Phase 1(도메인·라우팅) · **Phase 2(RSC·데이터페칭·캐싱·PPR)** · **Phase 4 슬라이스 1(Mock OIDC 로그인)** · Feature 기반 아키텍처 채택 · 소스 루트 `src/` 이전 · 학습 문서 01~08
- **현재 위치**: **열린 작업 갈래** — ① **인증 슬라이스 2**(가입·본인확인·CI/DI·비대면 실명확인) 미착수(별도 계획 필요) · ② Phase 3(Server Actions·폼) · Phase 5(테스트·배포)
- **진행 방식**: Phase 단위로 ①문서 재확인 → ②개념 설명 → ③예제 구현 → ④검증 → ⑤체크리스트 갱신 → ⑥다음 단계 합의. 인증 슬라이스는 subagent-driven-development 로 13 태스크 TDD 실행.
- **학습 문서 진행**: 01~08 완료(06 캐싱, 08 Mock OIDC 로그인 포함). 09(Mock 가입·실명확인)은 슬라이스 2 완료 후 작성 예정.

#### Phase 2 진행 메모 (데이터페칭 완료분)

- **Supabase 프로젝트**: `retirement-plan` (project_id `tlruulznrzdccmrplcjf`, ap-southeast-1).
- **스키마**: `subscribers` / `pension_accounts` / `holdings` 3테이블 + enum(`pension_type`, `product_category`) + FK + 인덱스. 금액은 `bigint`(원), 비중은 `smallint`(%).
- **RLS**: 전 테이블 활성화. **⚠️ 임시 정책** `phase2_temp_read_*` (anon·authenticated SELECT `using(true)`) — **Phase 4에서 `auth.uid()` 기반 본인-계좌-only 로 반드시 교체**.
- **시드**: Phase 1 Mock 과 동일(가입자 1, DC/IRP/DB 계좌 3, holdings 4).
- **타입**: `src/types/supabase.ts` 실제 스키마로 재생성 완료.
- **조회**: `queries.ts` → `await createServerClient()` + 중첩 `select`(N+1 방지) + `.order()` + snake→camel 매핑. `server-only` 의존성 추가됨.
- **검증**: `pnpm typecheck && pnpm lint` + `pnpm build` + 런타임 렌더(시드 값 출력) 통과.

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

### ▶ 다음 세션 재개 지점 (인증 슬라이스 2 — 가입·본인확인·실명확인)

- **설계(승인됨)**: [`docs/superpowers/specs/2026-06-18-mock-fintech-auth-design.md`](./superpowers/specs/2026-06-18-mock-fintech-auth-design.md) §7 플로 A, §10. 배경: `docs/learning/07-korean-fintech-auth.html`.
- **범위**: 휴대폰 본인확인 mock → **CI/DI 생성(`ci.ts` 단방향 해시)** → 비대면 실명확인 4중 2(`verification.ts` 순수 로직, 단위 테스트 1순위) → `/signup` → `subscribers`에 CI 연결.
- **다음 행동**: 슬라이스 2 전용 구현 계획을 `writing-plans` 로 작성 후 실행. 슬라이스 1의 세션·CI 접합·배럴 패턴 재사용.
- **이후**: 학습 문서 09 작성. RLS `auth.uid()`/Supabase JWT 연동은 스트레치(범위 외).
- **슬라이스 2(가입·본인확인·CI/DI·비대면 실명확인)는 범위 외 → 별도 계획 예정.**

> 재개 시: 이 문서 + `docs/ARCHITECTURE.md`(구조 규칙) + `AGENTS.md`(매 세션 자동 로드)를 먼저 확인.
> 검증 명령은 항상 `pnpm typecheck && pnpm lint`(+ 필요 시 `pnpm build`). `.env.local`에 Supabase 키 설정됨(연결 검증 완료).
> **미커밋 상태**: Phase 2 작업물·docs·spec 모두 아직 커밋 안 됨(사용자 요청 시 커밋).
