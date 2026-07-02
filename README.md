# start-nextjs16

Next.js 16 · React 19 · TypeScript 기반의 **모의(mock) 퇴직연금 서비스**.
Feature-First(기능 우선) 아키텍처로, OIDC 로그인 → 본인인증 회원가입 → 연금 계좌 조회/편집 흐름을 담고 있다.

> ⚠️ 이 프로젝트의 Next.js 16 은 학습에 익숙한 버전과 API·규칙이 다를 수 있다. 코드 작성 전 `node_modules/next/dist/docs/` 의 관련 가이드를 확인한다.

---

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 프레임워크 | Next.js `16.2.9` (App Router), React `19` |
| 언어 | TypeScript `5` |
| 데이터 | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) |
| 인증 | 자체 세션(JWT, `jose`) + Mock OIDC IdP |
| 폼·검증 | `react-hook-form` + `zod` |
| 스타일 | Tailwind CSS `4` |
| 테스트 | Vitest(단위) · Playwright(E2E) |

---

## 빠른 시작

```bash
pnpm install
cp .env.local.example .env.local   # Supabase 키 등 환경변수 채우기
pnpm dev                           # http://localhost:3000
```

| 스크립트 | 설명 |
|---|---|
| `pnpm dev` | 개발 서버 |
| `pnpm build` / `pnpm start` | 프로덕션 빌드 / 실행 |
| `pnpm lint` / `pnpm typecheck` | ESLint / 타입 검사 |
| `pnpm test` / `pnpm test:watch` | Vitest 단위 테스트 |
| `pnpm test:e2e` | Playwright E2E |

---

## 아키텍처 한눈에 보기

이 프로젝트는 **Feature-First(기능 응집)** 구조다. 도메인 코드는 `src/features/<domain>/` 한곳에 모으고,
`app/` 은 라우팅·조립만 담당한다. 구조 규칙의 기준이 되는 문서는 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) 이다.

### 의존성 방향 (단방향, 역방향 금지)

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│  lib/  types/│ ───▶ │   features/  │ ───▶ │    app/     │
│   (shared)  │      │   (domain)   │      │  (routing)  │
└─────────────┘      └──────────────┘      └─────────────┘
  기능을 모름          비즈니스 로직          라우팅·조립만
                     index.ts 로만 공개     공개 API 로만 import
```

- `app/` → `features/` : 공개 API(`@/features/<domain>`) 로만 import. 내부 경로 직접 참조 금지.
- `features/` → `lib/`·`types/` : 공유 인프라 사용 가능.
- `lib/`·`types/` → **어떤 feature 도 import 하지 않음** (역방향 금지).
- `@/*` 별칭은 `src/*` 를 가리킨다.

---

## 폴더 구조

```
start-nextj16/
├─ src/                            # 소스 루트 (@/* → src/*)
│  ├─ app/                         # ── 라우팅 전용 (얇게, 조립만) ──
│  │  ├─ layout.tsx  globals.css   #   루트 레이아웃·전역 스타일
│  │  ├─ (auth)/                   #   route group ─ URL 미반영
│  │  │  ├─ login/page.tsx         #     /login
│  │  │  └─ signup/page.tsx        #     /signup
│  │  ├─ (dashboard)/              #   route group ─ 로그인 후 영역
│  │  │  ├─ layout.tsx  loading.tsx
│  │  │  ├─ page.tsx               #     / (대시보드 홈)
│  │  │  ├─ accounts/[accountId]/  #     /accounts/:id (연금 계좌 상세)
│  │  │  ├─ settings/page.tsx      #     /settings
│  │  │  └─ admin/page.tsx         #     /admin
│  │  ├─ auth/callback/route.ts    #   OIDC 콜백 핸들러
│  │  ├─ api/revalidate/route.ts   #   캐시 재검증 API
│  │  └─ idp/                      #   ── Mock OIDC IdP 엔드포인트 ──
│  │     ├─ authorize/page.tsx     #     인가 화면
│  │     ├─ approve/route.ts       #     동의 처리
│  │     ├─ token/route.ts         #     토큰 발급
│  │     └─ userinfo/route.ts      #     사용자 정보
│  │
│  ├─ features/                    # ★ 도메인 기능 모듈 (핵심) ★
│  │  ├─ auth/                     #   ── 인증/세션 ──
│  │  │  ├─ index.ts               #     공개 API — 외부는 이 파일로만 접근
│  │  │  ├─ actions.ts             #     Server Actions (로그인·회원가입)
│  │  │  ├─ queries.ts             #     읽기(조회)
│  │  │  ├─ session.ts  jwt.ts     #     세션 발급/검증(jose)
│  │  │  ├─ oidc.ts  oidc-client.ts#     OIDC 연동
│  │  │  ├─ identity.ts verification.ts # 본인인증
│  │  │  ├─ schema.ts  constants.ts types.ts
│  │  │  └─ components/            #     기능 전용 UI
│  │  │     ├─ LoginButtons.tsx  SessionBadge.tsx
│  │  │     └─ SignupFlow.tsx  SignupStartForm.tsx  SignupVerifyForm.tsx
│  │  ├─ pension/                  #   ── 퇴직연금 ──
│  │  │  ├─ index.ts               #     공개 API
│  │  │  ├─ queries.ts  mutations.ts  actions.ts
│  │  │  ├─ calc.ts                #     순수 도메인 계산 로직(테스트 대상)
│  │  │  ├─ schema.ts  labels.ts  types.ts  admin.ts
│  │  │  └─ components/            #     AccountCard · SubscriberEditForm
│  │  │     └─ HoldingWeightEditor.tsx
│  │  └─ mock-idp/                 #   ── 모의 OIDC 발급기관 ──
│  │     ├─ index.ts  idp.ts  store.ts  ci.ts
│  │
│  ├─ lib/                         # 공유 인프라 (기능 무지)
│  │  ├─ supabase/                 #   client · server · service · cacheable
│  │  └─ format.ts
│  ├─ types/supabase.ts            # supabase gen types (자동생성)
│  └─ proxy.ts                     # 미들웨어/프록시
│
├─ docs/                           # 아키텍처·배포·학습 문서
│  ├─ ARCHITECTURE.md              #   구조 규칙 (단일 진실 공급원)
│  ├─ DEPLOYMENT.md  ROADMAP.md
│  └─ learning/                    #   단계별 학습 HTML (01~12)
├─ e2e/login.spec.ts               # Playwright E2E
├─ test/stubs/                     # 테스트 스텁 (server-only 등)
├─ public/                         # 정적 자산
└─ 설정: next.config.ts · tsconfig.json · vitest.config.ts
         playwright.config.ts · eslint.config.mjs · postcss.config.mjs
```

> 단위 테스트(`*.test.ts`)는 대상 파일 옆에 **colocate** 한다. (예: `calc.ts` ↔ `calc.test.ts`)

---

## Feature 모듈 해부

각 도메인은 아래 역할 파일로 구성되며, 외부에는 **`index.ts` 하나로 모아** 공개한다.

```
features/<domain>/
  index.ts        ← 공개 API. 외부는 @/features/<domain> 으로만 import
  queries.ts      ← 읽기(조회)
  actions.ts      ← 쓰기(Server Actions)
  mutations.ts    ← DB 변경 로직
  schema.ts       ← Zod 스키마 (입력 검증)
  calc.ts         ← 순수 도메인 로직 (테스트 용이)
  types.ts        ← 도메인 타입
  labels.ts       ← 표시용 상수
  components/      ← 기능 전용 컴포넌트
```

```
import 규칙
  외부 → feature       index.ts 로만  import { getAccounts, AccountCard } from "@/features/pension"   ✅
  feature 내부끼리     상대경로  import { calcReturnRate } from "../calc"                        ✅
  feature 내부 직접참조 (외부에서) import { getAccounts } from "@/features/pension/queries"      ❌
```

---

## 도메인 흐름

```
  [Mock IdP]                [auth feature]            [pension feature]
  /idp/authorize   ──▶  로그인 → 세션(JWT) 발급  ──▶  연금 계좌 조회·수익률 계산
  /idp/token              본인인증 회원가입              (calc.ts) · 보유비중 편집
  /idp/userinfo                                          /accounts/:id · /admin
```

---

## 더 알아보기

- 아키텍처 규칙 · 근거 — [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- 배포 절차 — [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- 로드맵 — [`docs/ROADMAP.md`](docs/ROADMAP.md)
- 단계별 학습 문서 — [`docs/learning/`](docs/learning/) (01 프로젝트 셋업 ~ 12 테스트·E2E·배포)
- AI 에이전트 작업 규칙 — [`AGENTS.md`](AGENTS.md)
