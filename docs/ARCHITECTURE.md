# 프로젝트 아키텍처 — Feature 기반 (Feature-First)

> 이 문서는 `start-nextjs16` 프로젝트의 **구조 규칙(단일 진실 공급원)** 이다.
> 모든 신규 코드는 이 규칙을 따른다. 패턴 비교·근거는 [`learning/03-design-patterns.html`](./learning/03-design-patterns.html) 참고.

## 채택 패턴

**Feature 기반(기능/도메인 중심) + Next.js 네이티브 Colocation.**
도메인 기능의 UI·로직·타입을 `features/<domain>/` 한곳에 응집시킨다. 확장형 프로덕션 앱에서
커뮤니티가 사실상 표준으로 보는 선택이며, 기능 단위 소유권·삭제 안전성·온보딩에 유리하다.

## 폴더 구조

소스 루트는 `src/` 다. 설정 파일(`next.config.ts`, `tsconfig.json` 등)과 `public/`·`docs/` 는 루트에 둔다.

```
src/                          # 소스 루트
  app/                        # 라우팅 전용 (얇게, 조립만)
    (dashboard)/              # route group — URL에 미반영
      layout.tsx page.tsx
      accounts/[accountId]/page.tsx
  features/                   # ★ 도메인 기능 모듈 (핵심)
    pension/
      components/             # 기능 전용 컴포넌트
        AccountCard.tsx
      queries.ts             # 읽기 (조회) — Phase 2부터 Supabase
      actions.ts             # 쓰기 (Server Actions) — Phase 3 추가 예정
      schema.ts              # Zod 스키마 — Phase 3 추가 예정
      calc.ts                # 순수 도메인 로직 (테스트 대상)
      labels.ts              # 표시용 상수
      types.ts               # 기능 도메인 타입
      index.ts               # 공개 API (배럴) — 외부는 여기로만 접근
  lib/                        # 공유 인프라 (기능 무지: 어떤 feature도 모름)
    supabase/client.ts server.ts
    format.ts
  types/                      # 전역 타입
    supabase.ts              # supabase gen types 자동생성
  components/ui/              # (예정) 공용 디자인시스템 — Atomic 성격
```

> `@/*` 별칭은 `./src/*` 를 가리킨다. 따라서 import 경로(`@/features/pension`, `@/lib/format`)는 그대로다.

## 의존성 규칙 (단방향)

```
lib/ · types/   →   features/   →   app/
   (shared)         (domain)      (routing)
```

- **`app/`** 는 `features/`의 **공개 API(배럴)** 만 import 한다. 비즈니스 로직을 직접 두지 않는다.
- **`features/`** 는 `lib/`·`types/`(shared)를 import 할 수 있다.
- **`lib/`·`types/`(shared)** 는 **어떤 feature도 import 하지 않는다.** (역방향 금지)
- feature 간 직접 의존은 지양한다. 공유가 필요하면 `lib/`(범용) 또는 공용 feature로 올린다.

## Import 규칙

| 위치 | 방식 | 예 |
|---|---|---|
| 외부(app, 타 feature) → feature | **배럴만** | `import { getAccounts, AccountCard } from "@/features/pension"` |
| feature 내부 끼리 | **상대경로** | `import { calcReturnRate } from "../calc"` |
| 무엇이든 → shared | **절대경로** | `import { formatKRW } from "@/lib/format"` |

- ❌ 내부 경로 직접 참조 금지: `import { getAccounts } from "@/features/pension/queries"`
- 공개하고 싶은 것만 `index.ts`에서 `export` 한다(캡슐화).

## feature 내부 파일 컨벤션

| 파일 | 책임 |
|---|---|
| `queries.ts` | 데이터 **읽기**. Server Component/Action에서 호출. |
| `actions.ts` | 데이터 **쓰기** = Server Actions (`"use server"`). |
| `schema.ts` | Zod 스키마(입력 검증). 폼·액션이 공유. |
| `calc.ts` | 순수 도메인 계산(부수효과 없음 → 단위 테스트 1순위). |
| `types.ts` | 기능 도메인 타입. |
| `labels.ts` | 표시용 상수/매핑. |
| `components/` | 기능 전용 컴포넌트(Server 우선, 필요 시 `"use client"`). |
| `index.ts` | 공개 API 배럴. |

### server-only 경계 (Phase 2부터 적용)

`queries.ts`·`actions.ts`가 Supabase 서버 클라이언트(`next/headers` 등)를 쓰기 시작하면
파일 상단에 `import "server-only";`를 추가해 **클라이언트 번들 유입을 차단**한다.
클라이언트 컴포넌트는 이 모듈들을 import 하지 않는다.

## 신규 기능 추가 절차

1. `features/<domain>/` 생성 (`types.ts`부터 — 타입 우선 설계).
2. `queries.ts`/`actions.ts`/`calc.ts`/`components/` 를 책임별로 작성.
3. `index.ts`에 **공개할 것만** export.
4. `app/`에서 배럴로 소비, 라우트는 조립만.
5. `pnpm typecheck && pnpm lint` 통과 확인.

## 확장 경로

- 기능이 늘면 `features/auth/`, `features/contributions/` … 동일 규칙으로 추가.
- 공용 UI는 `components/ui/`에 Atomic 성격(atoms/molecules)으로 정리.
- 규칙을 코드로 강제하려면 ESLint `import/no-restricted-paths` 로 의존 방향을 린트할 수 있다(추후 도입 검토).
