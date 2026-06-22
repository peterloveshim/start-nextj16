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

**학습 목표**: 세션 관리와 보안 경계를 익히고, `proxy.ts` 기반 세션 갱신과 RBAC/RLS를 구성한다.

- [ ] Supabase Auth 로그인/로그아웃
- [ ] 서버에서 `getUser()` 로 토큰 재검증 (`getSession()` 금지)
- [ ] **`proxy.ts` 세션 갱신** — `@supabase/ssr` 가 nodejs proxy 런타임에서 동작하는지 **문서로 검증 후** 적용
- [ ] route 보호 (미인증 시 `/login` 리다이렉트)
- [ ] RBAC: 가입자 / 관리자 권한 분리
- [ ] RLS 정책으로 "본인 계좌만 조회" 보장
- [ ] `pnpm typecheck && pnpm lint` 통과 확인

**산출물**: 로그인 + 본인 계좌만 접근 + 가입자/관리자 화면 분리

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

- **완료**: Phase 0(툴링·Supabase 연결) · Phase 1(도메인·라우팅) · **Phase 2(RSC·데이터페칭·캐싱·PPR)** · Feature 기반 아키텍처 채택 · 소스 루트 `src/` 이전 · 학습 문서 01~07
- **현재 위치**: **열린 작업 갈래** — ① ~~Phase 2 캐싱~~ **완료** · ② **인증 학습 슬라이스**(Phase 4 강화판) 설계 완료, 구현 계획 대기 · 그 외 Phase 3(Server Actions·폼)·Phase 5(테스트·배포)
- **진행 방식**: Phase 단위로 ①문서 재확인 → ②개념 설명 → ③예제 구현 → ④검증 → ⑤체크리스트 갱신 → ⑥다음 단계 합의
- **학습 문서 진행**: 01~07 완료(06 캐싱 포함). 08(Mock 인증 구현)은 해당 작업 완료 후 작성 예정.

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

### ▶ 다음 세션 재개 지점 (인증 학습 슬라이스 — Phase 4 강화판)

- **설계 완료·승인됨**: [`docs/superpowers/specs/2026-06-18-mock-fintech-auth-design.md`](./superpowers/specs/2026-06-18-mock-fintech-auth-design.md)
- **배경 지식**: `docs/learning/07-korean-fintech-auth.html`
- **범위**: 슬라이스 1(외부 간편인증 위임 OAuth2/OIDC) + 슬라이스 2(본인확인 + CI/DI + 비대면 실명확인 4중 2). 로컬·가상(mock IdP·본인확인기관), 외부 실연동 없음.
- **기반 결정**: **A안** — 자체 Mock IdP + 앱 발급 JWT 세션(jose). Supabase Auth 미사용. RLS는 방어선 유지 + 서버측 `subscriber_id` 필터로 "본인 계좌만" 시뮬레이션(spec 6장).
- **제외(후속)**: FIDO/WebAuthn, 2채널/OTP/FDS, 로그인 전 보안환경 리다이렉트.
- **구현 계획 작성 완료**(슬라이스 1 = 공통기반 + OIDC 로그인): [`docs/superpowers/plans/2026-06-22-mock-fintech-auth-slice1.md`](./superpowers/plans/2026-06-22-mock-fintech-auth-slice1.md) — 13 태스크 TDD. Next.js 16 규약(`proxy.ts` nodejs 고정·Route Handler·async cookies) 사전 검증 완료. **다음 행동**: subagent-driven-development(권장) 또는 executing-plans 로 실행.
- **선결 작업(계획 Task 1·2에 포함, 미적용)**: `subscribers.ci` 컬럼 마이그레이션 + 김퇴직에 `MOCK-CI-KIMTOIJIK-0001` 시드. `jose`·`zod`·`vitest` 설치. `.env.local`에 `SESSION_SECRET`·`MOCK_IDP_SECRET` 추가(사용자 작업).
- **슬라이스 2(가입·본인확인·CI/DI·비대면 실명확인)는 범위 외 → 별도 계획 예정.**

> 재개 시: 이 문서 + `docs/ARCHITECTURE.md`(구조 규칙) + `AGENTS.md`(매 세션 자동 로드)를 먼저 확인.
> 검증 명령은 항상 `pnpm typecheck && pnpm lint`(+ 필요 시 `pnpm build`). `.env.local`에 Supabase 키 설정됨(연결 검증 완료).
> **미커밋 상태**: Phase 2 작업물·docs·spec 모두 아직 커밋 안 됨(사용자 요청 시 커밋).
