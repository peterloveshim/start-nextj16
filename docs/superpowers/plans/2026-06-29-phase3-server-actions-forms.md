# Phase 3 — Server Actions·폼 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 인증된 가입자의 정보·운용상품 비중을 Server Action 으로 변경하고, RHF+Zod 이중 검증 · `useActionState` · `useOptimistic` · `updateTag`(read-your-own-writes) 를 실무 표준 방식으로 구현한다.

**Architecture:** pension 도메인에 응집(Feature-First). 순수 로직(`calc.ts`·`schema.ts`)은 `server-only` 없이 Vitest 로 TDD; 쓰기(`mutations.ts`)는 `service_role`(server-only)로 분리하고 읽기 `queries.ts`(use cache)와 명확히 구분; 액션(`actions.ts`)은 `getSession()`로 본인 확인 후 `session.sub` 범위로만 쓰고 `updateTag` 로 무효화. 폼은 client 컴포넌트(RHF+zodResolver+useActionState / useOptimistic).

**Tech Stack:** Next.js 16.2.9(App Router, cacheComponents), React 19.2.4, TypeScript strict, **react-hook-form + @hookform/resolvers**(신규), Zod, Supabase(service_role, 슬라이스 2 재사용), Vitest.

## Global Constraints

- **소스 루트 `src/`**; 도메인 코드는 `src/features/<domain>/`; `@/*` → `src/`. (AGENTS.md)
- **외부는 feature 공개 배럴(`@/features/pension`, `@/features/auth`)로만 import. 내부 경로 직접 참조 금지.** 신규 공개 심볼은 해당 feature `index.ts`에 추가.
- **의존 방향 단방향**: `lib`·`features/auth` → `features/pension` → `app`. `app/`은 조립만(비즈니스 로직 금지).
- **서버 전용 모듈 상단 `import "server-only";`**(쿠키/DB/env). 순수 로직(`calc.ts`·`schema.ts`)에는 금지(Vitest 테스트 가능해야).
- 들여쓰기 2칸, 한글 주석, strict(`any` 금지), 함수 반환 타입 명시, `null` 대신 `undefined`.
- **모든 사용자 입력은 서버측 Zod 재검증**(클라 검증은 UX). 에러 메시지 **한국어**. 액션 반환 통일 형식 `{ ok: boolean; message?: string }`.
- **모든 Server Action 은 `getSession()`로 인증 재검증**(proxy 만 믿지 않음, spec §6). 쓰기는 `session.sub` 범위로 제한.
- **쓰기는 `service_role` 클라이언트**(`@/lib/supabase/service`, server-only, 슬라이스 2 재사용). 시크릿 커밋 금지.
- **캐시 무효화는 `updateTag`**(액션 내, read-your-own-writes). Phase 2 의 `revalidateTag(tag,'max')`(Route Handler·SWR)와 대조.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>` 한 줄.
- 검증: 순수 로직 `pnpm test`; 변경 후 `pnpm typecheck && pnpm lint`; 폼/PPR 영향 시 `pnpm build`.

## 범위 경계
- 포함: 가입자 정보 수정(이름·회사) + 운용상품 비중 변경(한 계좌, holdings weight, 합 100). DB형 계좌(holdings 빈 배열)는 비중 편집기 미노출.
- 제외(슬라이스 3): RBAC, "본인 계좌만" RLS(`auth.uid()`), 세션 갱신. 운용상품 추가/삭제·계좌 개설. shadcn/ui 도입.

## File Structure

**생성**
- `src/features/pension/schema.ts` — `updateSubscriberSchema`, `updateWeightsSchema`(합 100 `.refine`) + 추론 타입.
- `src/features/pension/schema.test.ts`
- `src/features/pension/mutations.ts` (server-only) — `writeSubscriber`, `writeHoldingWeights`(service_role, 소유권 확인).
- `src/features/pension/actions.ts` ("use server") — `updateSubscriberAction`, `updateHoldingWeightsAction`, `ActionState` 타입.
- `src/features/pension/components/SubscriberEditForm.tsx` ('use client') — RHF + zodResolver + useActionState.
- `src/features/pension/components/HoldingWeightEditor.tsx` ('use client') — useOptimistic + useTransition.
- `src/app/(dashboard)/settings/page.tsx` — 가입자 정보 수정 라우트(조립만).
- `docs/learning/10-server-actions-forms.html`

**수정**
- `src/features/pension/calc.ts` — `sumWeights`, `evaluationFromWeight` 추가.
- `src/features/pension/calc.test.ts` (없으면 생성) — 두 함수 테스트.
- `src/features/pension/index.ts` — 신규 공개 심볼 배럴 추가.
- `src/app/(dashboard)/accounts/[accountId]/page.tsx` — holdings 편집 섹션을 `HoldingWeightEditor` 로 교체(holdings 있을 때).
- `src/proxy.ts` — matcher 에 `/settings` 추가.
- `package.json` — `react-hook-form`, `@hookform/resolvers` 추가(Task 5).
- `docs/learning/index.html`, `docs/ROADMAP.md`.

---

## Task 1: `calc.ts` — `sumWeights` / `evaluationFromWeight` (순수, TDD)

**Files:**
- Modify: `src/features/pension/calc.ts`
- Test: `src/features/pension/calc.test.ts` (생성)

**Interfaces:**
- Produces:
  - `sumWeights(items: { weight: number }[]): number`
  - `evaluationFromWeight(reserve: number, weight: number): number` — `Math.round(reserve * weight / 100)`

- [ ] **Step 1: 실패 테스트 작성**

Create `src/features/pension/calc.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import { evaluationFromWeight, sumWeights } from "./calc";

describe("sumWeights", () => {
  it("비중 합을 더한다", () => {
    expect(sumWeights([{ weight: 60 }, { weight: 40 }])).toBe(100);
  });

  it("빈 배열은 0", () => {
    expect(sumWeights([])).toBe(0);
  });
});

describe("evaluationFromWeight", () => {
  it("적립금 * 비중 / 100 을 반올림한다", () => {
    expect(evaluationFromWeight(10_000_000, 30)).toBe(3_000_000);
  });

  it("반올림 처리", () => {
    expect(evaluationFromWeight(10_000_000, 33)).toBe(3_300_000);
    expect(evaluationFromWeight(999, 50)).toBe(500); // 499.5 → 500
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `pnpm test src/features/pension/calc.test.ts`
Expected: FAIL ("sumWeights is not exported" / undefined).

- [ ] **Step 3: 구현**

Modify `src/features/pension/calc.ts` — 파일 끝에 추가:
```ts
/** 운용상품 비중(%) 합계 */
export function sumWeights(items: { weight: number }[]): number {
  return items.reduce((total, item) => total + item.weight, 0);
}

/** 비중(%) → 평가금액(원) 환산. 적립금 기준 재계산(반올림). */
export function evaluationFromWeight(reserve: number, weight: number): number {
  return Math.round((reserve * weight) / 100);
}
```

- [ ] **Step 4: 통과 확인**

Run: `pnpm test src/features/pension/calc.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/features/pension/calc.ts src/features/pension/calc.test.ts
git commit -m "$(cat <<'EOF'
feat: add sumWeights and evaluationFromWeight pension calcs

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: `schema.ts` — 가입자/비중 변경 Zod 스키마 (TDD)

**Files:**
- Create: `src/features/pension/schema.ts`
- Test: `src/features/pension/schema.test.ts`

**Interfaces:**
- Produces:
  - `updateSubscriberSchema` — `{ name: string(trim min1); employer: string(trim min1) }`
  - `updateWeightsSchema` — `{ accountId: string(min1); weights: { holdingId: string(min1); weight: number int 0..100 }[](min1) }` + `.refine(합 === 100)`
  - `type UpdateSubscriberInput = z.infer<typeof updateSubscriberSchema>`
  - `type UpdateWeightsInput = z.infer<typeof updateWeightsSchema>`

- [ ] **Step 1: 실패 테스트 작성**

Create `src/features/pension/schema.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import { updateSubscriberSchema, updateWeightsSchema } from "./schema";

describe("updateSubscriberSchema", () => {
  it("정상 입력 통과", () => {
    expect(
      updateSubscriberSchema.safeParse({ name: "김퇴직", employer: "퇴직연금㈜" })
        .success,
    ).toBe(true);
  });

  it("빈 이름 거부", () => {
    expect(
      updateSubscriberSchema.safeParse({ name: " ", employer: "회사" }).success,
    ).toBe(false);
  });
});

describe("updateWeightsSchema", () => {
  const base = {
    accountId: "acc-1",
    weights: [
      { holdingId: "h1", weight: 60 },
      { holdingId: "h2", weight: 40 },
    ],
  };

  it("합 100 통과", () => {
    expect(updateWeightsSchema.safeParse(base).success).toBe(true);
  });

  it("합 99 거부", () => {
    const bad = { ...base, weights: [{ holdingId: "h1", weight: 99 }] };
    expect(updateWeightsSchema.safeParse(bad).success).toBe(false);
  });

  it("합 101 거부", () => {
    const bad = {
      accountId: "acc-1",
      weights: [
        { holdingId: "h1", weight: 60 },
        { holdingId: "h2", weight: 41 },
      ],
    };
    expect(updateWeightsSchema.safeParse(bad).success).toBe(false);
  });

  it("음수 비중 거부", () => {
    const bad = {
      accountId: "acc-1",
      weights: [
        { holdingId: "h1", weight: -10 },
        { holdingId: "h2", weight: 110 },
      ],
    };
    expect(updateWeightsSchema.safeParse(bad).success).toBe(false);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `pnpm test src/features/pension/schema.test.ts`
Expected: FAIL ("Cannot find module './schema'").

- [ ] **Step 3: 구현**

Create `src/features/pension/schema.ts`:
```ts
import { z } from "zod";

// 가입자 정보 수정 입력. 클라(RHF resolver)와 서버 액션이 같은 스키마를 공유한다.
export const updateSubscriberSchema = z.object({
  name: z.string().trim().min(1, "이름을 입력하세요."),
  employer: z.string().trim().min(1, "회사명을 입력하세요."),
});

// 운용상품 비중 변경 입력. 비중 합이 정확히 100% 여야 한다.
export const updateWeightsSchema = z
  .object({
    accountId: z.string().min(1),
    weights: z
      .array(
        z.object({
          holdingId: z.string().min(1),
          weight: z.number().int().min(0).max(100),
        }),
      )
      .min(1),
  })
  .refine(
    (data) => data.weights.reduce((sum, w) => sum + w.weight, 0) === 100,
    { message: "비중의 합은 100% 여야 합니다.", path: ["weights"] },
  );

export type UpdateSubscriberInput = z.infer<typeof updateSubscriberSchema>;
export type UpdateWeightsInput = z.infer<typeof updateWeightsSchema>;
```

- [ ] **Step 4: 통과 확인**

Run: `pnpm test src/features/pension/schema.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/features/pension/schema.ts src/features/pension/schema.test.ts
git commit -m "$(cat <<'EOF'
feat: add pension update zod schemas (subscriber, weights sum-100)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: `mutations.ts` — service_role 쓰기 (server-only)

**Files:**
- Create: `src/features/pension/mutations.ts`

**Interfaces:**
- Consumes: `createServiceClient` from `@/lib/supabase/service`; `evaluationFromWeight` from `./calc` (Task 1).
- Produces:
  - `writeSubscriber(id: string, input: { name: string; employer: string }): Promise<void>`
  - `writeHoldingWeights(accountId: string, subscriberId: string, weights: { holdingId: string; weight: number }[]): Promise<{ ok: boolean; message?: string }>`

> DB 통합 — 단위 테스트 없음. 검증은 typecheck + Task 7 런타임.

- [ ] **Step 1: 구현**

Create `src/features/pension/mutations.ts`:
```ts
import "server-only";

import { createServiceClient } from "@/lib/supabase/service";

import { evaluationFromWeight } from "./calc";

// 가입자 정보 변경(관리자 권한 — service_role, RLS 우회). 호출자(액션)가 본인 id 를 넘긴다.
export async function writeSubscriber(
  id: string,
  input: { name: string; employer: string },
): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("subscribers")
    .update({ name: input.name, employer: input.employer })
    .eq("id", id);

  if (error) throw new Error(`가입자 정보 변경 실패: ${error.message}`);
}

// 운용상품 비중 변경. 계좌가 본인(subscriberId) 소유인지 먼저 확인하고,
// 각 holding 의 weight 와 evaluation(적립금 기준 재계산)을 갱신한다.
export async function writeHoldingWeights(
  accountId: string,
  subscriberId: string,
  weights: { holdingId: string; weight: number }[],
): Promise<{ ok: boolean; message?: string }> {
  const supabase = createServiceClient();

  // 1) 소유권 확인 + 적립금 조회(평가액 재계산용).
  const { data: account, error: accErr } = await supabase
    .from("pension_accounts")
    .select("id, reserve")
    .eq("id", accountId)
    .eq("subscriber_id", subscriberId)
    .maybeSingle();

  if (accErr) throw new Error(`계좌 확인 실패: ${accErr.message}`);
  if (!account) return { ok: false, message: "본인 명의 계좌가 아닙니다." };

  // 2) 각 holding 갱신(account_id 로 범위 제한 — 다른 계좌 holding 변경 방지).
  for (const w of weights) {
    const { error } = await supabase
      .from("holdings")
      .update({
        weight: w.weight,
        evaluation: evaluationFromWeight(account.reserve, w.weight),
      })
      .eq("id", w.holdingId)
      .eq("account_id", accountId);

    if (error) throw new Error(`운용상품 변경 실패: ${error.message}`);
  }

  return { ok: true };
}
```

- [ ] **Step 2: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/features/pension/mutations.ts
git commit -m "$(cat <<'EOF'
feat: add pension service-role mutations (subscriber, holding weights)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: `actions.ts` — Server Actions + 배럴

**Files:**
- Modify: `src/features/pension/types.ts` (`ActionState` 추가)
- Create: `src/features/pension/actions.ts`
- Modify: `src/features/pension/index.ts`

**Interfaces:**
- Consumes: `getSession` from `@/features/auth`; `updateSubscriberSchema`/`updateWeightsSchema`(Task 2); `writeSubscriber`/`writeHoldingWeights`(Task 3); `updateTag` from `next/cache`; `ActionState` from `./types`.
- Produces:
  - `type ActionState = { ok: boolean; message?: string }` (in `types.ts`, 배럴 `export type * from "./types"` 로 자동 공개)
  - `updateSubscriberAction(prevState: ActionState, formData: FormData): Promise<ActionState>` (배럴 명시 export)
  - `updateHoldingWeightsAction(input: { accountId: string; weights: { holdingId: string; weight: number }[] }): Promise<ActionState>` (배럴 명시 export)

> ⚠️ **중요**: `ActionState` 는 `actions.ts`("use server")가 아니라 `types.ts` 에 둔다. "use server" 파일의 export 는 async 서버 함수로 제약되므로 타입 export 가 Next 16.2.9 에서 깨질 수 있다(AGENTS.md 경고). `types.ts`(타입 전용, client 안전)에 두면 actions·client 컴포넌트가 모두 안전하게 import 한다.

- [ ] **Step 1: `types.ts` 에 `ActionState` 추가**

Modify `src/features/pension/types.ts` — 파일 끝에 추가:
```ts
/** Server Action 반환 통일 형식(한국어 메시지). useActionState 의 state 로 쓰인다. */
export type ActionState = { ok: boolean; message?: string };
```

- [ ] **Step 2: 구현 — actions**

Create `src/features/pension/actions.ts`:
```ts
"use server";

import { updateTag } from "next/cache";

import { getSession } from "@/features/auth";

import { writeHoldingWeights, writeSubscriber } from "./mutations";
import { updateSubscriberSchema, updateWeightsSchema } from "./schema";

import type { ActionState } from "./types";

// 가입자 정보 수정(useActionState 시그니처). 인증 재검증 → 서버 Zod → 본인범위 쓰기 → updateTag.
export async function updateSubscriberAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { ok: false, message: "로그인이 필요합니다." };

  const parsed = updateSubscriberSchema.safeParse({
    name: formData.get("name"),
    employer: formData.get("employer"),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "입력값을 확인하세요." };
  }

  await writeSubscriber(session.sub, parsed.data);
  // read-your-own-writes: 다음 렌더에서 캐시된 getSubscriber('subscriber' 태그)가 신선값.
  updateTag("subscriber");
  return { ok: true, message: "저장되었습니다." };
}

// 운용상품 비중 변경(객체 인자 — useOptimistic + startTransition 에서 호출).
export async function updateHoldingWeightsAction(input: {
  accountId: string;
  weights: { holdingId: string; weight: number }[];
}): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { ok: false, message: "로그인이 필요합니다." };

  const parsed = updateWeightsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "비중을 확인하세요." };
  }

  const result = await writeHoldingWeights(
    parsed.data.accountId,
    session.sub,
    parsed.data.weights,
  );
  if (!result.ok) return result;

  // 계좌 목록·해당 계좌 태그 무효화(read-your-own-writes).
  updateTag("accounts");
  updateTag(`account-${parsed.data.accountId}`);
  return { ok: true, message: "비중이 변경되었습니다." };
}
```

- [ ] **Step 3: 배럴 export 추가**

Modify `src/features/pension/index.ts` — `export * from "./queries";` 아래에 추가:
```ts
export * from "./schema";
export { updateSubscriberAction, updateHoldingWeightsAction } from "./actions";
```

> 주의: `ActionState` 는 `types.ts` 에 있고 배럴이 이미 `export type * from "./types"` 로 공개하므로 별도 export 불필요. `actions.ts`("use server")는 `export *` 로 내보내지 않고 함수만 명시 export(타입 섞임 방지). `schema.ts`는 순수 모듈이라 `export *` 안전.

- [ ] **Step 4: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/pension/types.ts src/features/pension/actions.ts src/features/pension/index.ts
git commit -m "$(cat <<'EOF'
feat: add pension server actions (update subscriber, holding weights)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: 가입자 정보 폼 — RHF + useActionState + `/settings` 라우트

**Files:**
- Modify: `package.json` (의존성 추가)
- Create: `src/features/pension/components/SubscriberEditForm.tsx`
- Modify: `src/features/pension/index.ts`
- Create: `src/app/(dashboard)/settings/page.tsx`
- Modify: `src/proxy.ts`
- Modify: `src/app/(dashboard)/layout.tsx` (`/settings` 네비 링크)

**Interfaces:**
- Consumes (client 컴포넌트는 **상대경로**로 — 같은 feature 내부 + server-only 유입 방지): `updateSubscriberAction`/`ActionState` from `../actions`; `updateSubscriberSchema`/`UpdateSubscriberInput` from `../schema`. 페이지(Server Component)는 배럴에서 `getSubscriber`/`SubscriberEditForm`.
- Produces (배럴 export): `SubscriberEditForm`.

> ⚠️ **중요**: `SubscriberEditForm`('use client')은 `@/features/pension` **배럴을 import 하지 않는다**. 배럴은 `queries.ts`(server-only)를 재export 하므로 client 번들에 끌려와 빌드가 깨진다. 같은 feature 내부라 상대경로(`../actions`·`../schema`)가 맞다(슬라이스 2 `SignupFlow`가 `../identity` 쓰던 패턴과 동일). `../actions`는 "use server" 파일이라 client 에서 액션·타입 import 가능(server-only 아님). `formatKRW` 류 lib 은 `@/lib/format`(공유, client 안전).

- [ ] **Step 1: RHF 의존성 설치**

Run: `pnpm add react-hook-form @hookform/resolvers`
Expected: 설치 성공. `package.json` dependencies 에 두 패키지 추가됨.

- [ ] **Step 2: 폼 컴포넌트 작성**

Create `src/features/pension/components/SubscriberEditForm.tsx`:
```tsx
"use client";

import { startTransition, useActionState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

// 같은 feature 내부 → 상대경로. 배럴(@/features/pension)은 server-only queries 를
// 재export 하므로 client 컴포넌트에서 import 하면 빌드가 깨진다.
import { updateSubscriberAction } from "../actions";
import {
  updateSubscriberSchema,
  type UpdateSubscriberInput,
} from "../schema";

import type { ActionState } from "../types";

type SubscriberEditFormProps = { defaultName: string; defaultEmployer: string };

const INITIAL: ActionState = { ok: false };

// 가입자 정보 수정 폼. RHF + zodResolver(클라 검증) → useActionState(서버 액션 상태).
export function SubscriberEditForm({
  defaultName,
  defaultEmployer,
}: SubscriberEditFormProps): React.ReactElement {
  const [state, formAction, isPending] = useActionState(
    updateSubscriberAction,
    INITIAL,
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateSubscriberInput>({
    resolver: zodResolver(updateSubscriberSchema),
    defaultValues: { name: defaultName, employer: defaultEmployer },
  });

  // RHF 로 클라 검증 통과 시 FormData 를 만들어 서버 액션을 transition 안에서 호출.
  const onValid = (data: UpdateSubscriberInput): void => {
    const formData = new FormData();
    formData.set("name", data.name);
    formData.set("employer", data.employer);
    startTransition(() => formAction(formData));
  };

  return (
    <form onSubmit={handleSubmit(onValid)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        이름
        <input
          {...register("name")}
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
        {errors.name && (
          <span className="text-xs text-red-600">{errors.name.message}</span>
        )}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        회사명
        <input
          {...register("employer")}
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
        {errors.employer && (
          <span className="text-xs text-red-600">
            {errors.employer.message}
          </span>
        )}
      </label>
      {state.message && (
        <p
          className={
            state.ok ? "text-sm text-green-600" : "text-sm text-red-600"
          }
        >
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-foreground py-3 text-background disabled:opacity-60"
      >
        {isPending ? "저장 중…" : "저장"}
      </button>
    </form>
  );
}
```

- [ ] **Step 3: 배럴 export 추가**

Modify `src/features/pension/index.ts` — 컴포넌트 export 부근에 추가:
```ts
export { SubscriberEditForm } from "./components/SubscriberEditForm";
```

- [ ] **Step 4: `/settings` 라우트(조립만)**

Create `src/app/(dashboard)/settings/page.tsx`:
```tsx
import { Suspense } from "react";

import { getSubscriber, SubscriberEditForm } from "@/features/pension";

// 가입자 정보 수정 페이지. 조립만 — 폼 로직은 SubscriberEditForm(feature).
// cacheComponents: getSubscriber 는 캐시된 조회라 셸에 포함, 폼은 client island.
export default function SettingsPage(): React.ReactElement {
  return (
    <div className="flex max-w-md flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">내 정보 수정</h1>
      <Suspense fallback={<p className="text-sm text-black/60">불러오는 중…</p>}>
        <SettingsForm />
      </Suspense>
    </div>
  );
}

// 캐시된 가입자 정보를 읽어 폼 기본값으로 전달.
async function SettingsForm(): Promise<React.ReactElement> {
  const subscriber = await getSubscriber();
  return (
    <SubscriberEditForm
      defaultName={subscriber.name}
      defaultEmployer={subscriber.employer}
    />
  );
}
```

- [ ] **Step 5: proxy 보호 추가**

Modify `src/proxy.ts` — `config.matcher` 배열에 `/settings` 추가:
```ts
export const config = {
  matcher: ["/", "/accounts/:path*", "/settings"],
};
```

- [ ] **Step 6: 대시보드 헤더에 `/settings` 링크 추가**

Modify `src/app/(dashboard)/layout.tsx` — 헤더 우측의 `SessionBadge` 옆에 `/settings` 링크를 둔다. 기존 `<Suspense>…<SessionBadge /></Suspense>` 를 다음으로 교체(우측을 `<nav>` 로 묶음):
```tsx
        <nav className="flex items-center gap-4">
          <Link
            href="/settings"
            className="text-sm text-black/60 hover:underline dark:text-white/60"
          >
            내 정보
          </Link>
          <Suspense
            fallback={
              <span className="text-sm text-black/40 dark:text-white/40">
                …
              </span>
            }
          >
            <SessionBadge />
          </Suspense>
        </nav>
```
(`Link` 는 이미 import 되어 있다. 다른 부분은 그대로.)

- [ ] **Step 7: 빌드 검증**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: PASS. 빌드 라우트 요약에 `/settings` 등장(◐ 또는 동적). 프리렌더 위반 없음.

- [ ] **Step 8: Commit**

```bash
git add package.json pnpm-lock.yaml src/features/pension/components/SubscriberEditForm.tsx src/features/pension/index.ts "src/app/(dashboard)/settings/page.tsx" src/proxy.ts "src/app/(dashboard)/layout.tsx"
git commit -m "$(cat <<'EOF'
feat: add subscriber edit form (RHF + useActionState) and /settings route

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: 운용상품 비중 편집기 — useOptimistic + 계좌상세 통합

**Files:**
- Create: `src/features/pension/components/HoldingWeightEditor.tsx`
- Modify: `src/features/pension/index.ts`
- Modify: `src/app/(dashboard)/accounts/[accountId]/page.tsx`

**Interfaces:**
- Consumes (client 컴포넌트 → **상대경로**): `updateHoldingWeightsAction` from `../actions`; `sumWeights`/`evaluationFromWeight` from `../calc`; `formatKRW` from `@/lib/format`(lib, client 안전).
- Produces (배럴 export): `HoldingWeightEditor`.

> ⚠️ **중요**: 이 'use client' 컴포넌트도 `@/features/pension` 배럴을 import 하지 않는다(server-only `queries.ts` 유입 방지). `../actions`·`../calc` 상대경로 사용.

- [ ] **Step 1: 편집기 컴포넌트 작성**

Create `src/features/pension/components/HoldingWeightEditor.tsx`:
```tsx
"use client";

import { useOptimistic, useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import { formatKRW } from "@/lib/format";

// 같은 feature 내부 → 상대경로(배럴은 server-only queries 재export 라 client 에서 금지).
import { updateHoldingWeightsAction } from "../actions";
import { evaluationFromWeight, sumWeights } from "../calc";

type EditorHolding = {
  id: string;
  name: string;
  category: string;
  weight: number;
};

type HoldingWeightEditorProps = {
  accountId: string;
  reserve: number;
  holdings: EditorHolding[];
};

// 운용상품 비중 편집기. useOptimistic 로 서버 확정 전 즉시 반영(실패 시 롤백),
// updateTag(액션) + router.refresh(성공 시)로 확정값을 다시 가져온다.
export function HoldingWeightEditor({
  accountId,
  reserve,
  holdings,
}: HoldingWeightEditorProps): React.ReactElement {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | undefined>(undefined);

  // 입력 중인 draft(제어 컴포넌트). 서버 확정값(holdings)으로 초기화.
  const [draft, setDraft] = useState<EditorHolding[]>(holdings);

  // 서버 확정 holdings 에 대한 낙관적 상태. 저장 누르면 draft 를 낙관적으로 표시.
  const [optimistic, setOptimistic] = useOptimistic(holdings);

  const total = sumWeights(draft);

  const setWeight = (id: string, weight: number): void => {
    setDraft((prev) =>
      prev.map((h) => (h.id === id ? { ...h, weight } : h)),
    );
  };

  const onSave = (): void => {
    if (total !== 100) {
      setMessage("비중의 합은 100% 여야 합니다.");
      return;
    }
    setMessage(undefined);
    startTransition(async () => {
      // 낙관적 반영(트랜지션 동안 표시).
      setOptimistic(draft);
      const result = await updateHoldingWeightsAction({
        accountId,
        weights: draft.map((h) => ({ holdingId: h.id, weight: h.weight })),
      });
      setMessage(result.message);
      // 성공 시 서버 컴포넌트를 새로고침 → 확정 holdings 가 props 로 갱신되어 정합.
      if (result.ok) router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-black/10 dark:divide-white/10">
        {draft.map((h) => {
          // 낙관적 평가액(저장 중에는 낙관 비중, 평상시엔 draft 비중 기준).
          const shown = optimistic.find((o) => o.id === h.id) ?? h;
          return (
            <li key={h.id} className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium">{h.name}</p>
                <p className="text-xs text-black/50 dark:text-white/50">
                  {h.category} ·{" "}
                  {formatKRW(evaluationFromWeight(reserve, shown.weight))}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={h.weight}
                  onChange={(e) => setWeight(h.id, Number(e.target.value))}
                  className="w-20 rounded-lg border border-black/15 px-2 py-1 text-right dark:border-white/20"
                />
                %
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between text-sm">
        <span className={total === 100 ? "text-black/60" : "text-red-600"}>
          합계 {total}%
        </span>
        {message && (
          <span className={isPending ? "text-black/60" : "text-black/80"}>
            {message}
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={onSave}
        disabled={isPending || total !== 100}
        className="self-start rounded-lg bg-foreground px-4 py-2 text-sm text-background disabled:opacity-60"
      >
        {isPending ? "변경 중…" : "비중 변경"}
      </button>
    </div>
  );
}
```

- [ ] **Step 2: 배럴 export 추가**

Modify `src/features/pension/index.ts` — 추가:
```ts
export { HoldingWeightEditor } from "./components/HoldingWeightEditor";
```

- [ ] **Step 3: 계좌상세 페이지 통합**

Modify `src/app/(dashboard)/accounts/[accountId]/page.tsx`:
1. import 에 `HoldingWeightEditor` 추가(`@/features/pension` 배럴에서, 기존 import 블록에 병합):
```tsx
import {
  calcProfit,
  calcReturnRate,
  getAccountById,
  HoldingWeightEditor,
  PENSION_TYPE_LABEL,
} from "@/features/pension";
```
2. "운용상품" `<section>` 내부에서, holdings 가 있을 때의 `<ul>...</ul>` 블록을 `HoldingWeightEditor` 호출로 교체(빈 배열 안내 문구는 유지):
```tsx
      <section>
        <h2 className="mb-3 text-sm font-medium text-black/60 dark:text-white/60">
          운용상품
        </h2>
        {account.holdings.length === 0 ? (
          <p className="text-sm text-black/60 dark:text-white/60">
            DB형은 회사가 적립금을 운용하므로 개별 운용상품이 없습니다.
          </p>
        ) : (
          <HoldingWeightEditor
            accountId={account.id}
            reserve={account.reserve}
            holdings={account.holdings.map((h) => ({
              id: h.id,
              name: h.name,
              category: h.category,
              weight: h.weight,
            }))}
          />
        )}
      </section>
```

- [ ] **Step 4: 빌드 검증**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: PASS. `/accounts/[accountId]` 여전히 ◐ PPR, 프리렌더 위반 없음.

- [ ] **Step 5: Commit**

```bash
git add src/features/pension/components/HoldingWeightEditor.tsx src/features/pension/index.ts "src/app/(dashboard)/accounts/[accountId]/page.tsx"
git commit -m "$(cat <<'EOF'
feat: add holding weight editor (useOptimistic) on account detail

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: 전체 검증 — 단위/타입/린트/빌드 + 런타임 렌더

**Files:** (검증 전용 — 코드 변경 없음. 발견 시 해당 태스크 수정)

> 서버 액션은 curl 직접 호출 불가(액션 ID 암호화). 자동 게이트 + 런타임 페이지 렌더로 검증한다. 변경 반영(write→updateTag→UI)의 완전한 UI E2E 는 사용자 수동 브라우저 스모크 필요(슬라이스 2와 동일 제약).

- [ ] **Step 1: 전체 단위 테스트**

Run: `pnpm test`
Expected: PASS. 슬라이스 2까지 32 + Phase 3 신규(calc 4 + schema 6 = 10) = **42 통과**.

- [ ] **Step 2: 타입·린트·빌드**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: 모두 PASS. 라우트 요약에 `/settings` 등장, `/accounts/[accountId]` ◐ PPR.

- [ ] **Step 3: 런타임 렌더 스모크 (인증 쿠키 없이 → proxy 보호 확인)**

`.env.local` 에 `SESSION_SECRET` 설정된 상태에서 `pnpm start`(또는 dev). 인증 없이:
- `curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3000/settings` → 307/302 + `/login` (proxy 보호).
Expected: `/settings` 미인증 접근이 `/login` 으로 리다이렉트.

- [ ] **Step 4: 결과 기록**

자동 게이트(42 tests, typecheck, lint, build) + proxy 보호 결과를 다음 태스크 학습 문서/ROADMAP 에 정직하게 반영. 로그인 후 폼 동작(저장→즉시 반영, 비중 합 100 검증, 낙관적 UI)은 **사용자 수동 브라우저 스모크** 항목으로 명시.

> 검증 전용 — 커밋 없음. 코드 수정 발생 시 해당 Task 컨벤션으로 커밋.

---

## Task 8: 학습 문서 10 + 목차 + ROADMAP

**Files:**
- Create: `docs/learning/10-server-actions-forms.html`
- Modify: `docs/learning/index.html`
- Modify: `docs/ROADMAP.md`

**Interfaces:** 문서/체크리스트만.

- [ ] **Step 1: 학습 문서 10 작성**

Create `docs/learning/10-server-actions-forms.html` — 기존 `docs/learning/09-mock-fintech-signup.html` 와 동일 스타일/CSS(`assets/style.css`, 같은 class 셋). 포함:
- **Server Action 두 호출 방식**: `form action`(useActionState) vs 함수 인자 + `startTransition`(useOptimistic). 코드 대조.
- **`useActionState`**: `[state, formAction, isPending]` 흐름 + RHF(zodResolver) → handleSubmit → FormData → formAction 통합 시각화.
- **`useOptimistic`**: 서버 확정 전 즉시 반영 → 성공 시 `router.refresh()` 정합 / 실패 시 자동 롤백. 다이어그램.
- **`updateTag` vs `revalidateTag` 대조표**: 액션 전용/즉시 대기(read-your-writes) vs Route Handler 가능/SWR(`'max'`). Phase 2(06 문서)의 revalidateTag 연결.
- **이중 검증**: 클라(RHF+zodResolver, UX) ↔ 서버(액션 내 Zod, 신뢰 경계). 같은 스키마 공유.
- **서버측 인증 재검증**: 모든 액션이 `getSession()` → `session.sub` 범위 쓰기(proxy 불신, spec §6).
- 06(캐싱)·09(가입)와의 연결 링크.

- [ ] **Step 2: 목차에 10 추가**

Modify `docs/learning/index.html` — `09` 항목 뒤에 `10-server-actions-forms.html`(제목: "Server Actions·폼 — 데이터 변경·낙관적 UI·updateTag") 링크를 동일 마크업으로 추가, 완료 표기.

- [ ] **Step 3: ROADMAP — Phase 3 완료 갱신**

Modify `docs/ROADMAP.md`:
- Phase 3 체크리스트 항목 전부 `[x]` 로(Server Action 수정, RHF+Zod, `useActionState`, `useOptimistic`, 액션 후 `updateTag`, 통일 에러·한국어, 검증 통과).
- "✅ Phase 3 — Server Actions·폼 완료" 요약 블록 추가(슬라이스 2 블록 형식): 구현 파일, **42 tests**, RHF+zodResolver, useActionState/useOptimistic, updateTag(read-your-writes) vs Phase2 revalidateTag, service_role 쓰기+session.sub 범위, 학습문서 10. **정직성**: 자동 게이트(42/42·typecheck·lint·build) + proxy 보호 확인 통과; 로그인 후 폼 UI E2E 는 사용자 수동 브라우저 스모크 필요(과장 금지).
- "진행 현황": 완료에 Phase 3 추가; 현재 위치 = 슬라이스 3(RBAC·본인계좌 RLS)·Phase 5.

- [ ] **Step 4: 검증**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS(문서 변경, 회귀 확인용).

- [ ] **Step 5: Commit**

```bash
git add docs/learning/10-server-actions-forms.html docs/learning/index.html docs/ROADMAP.md
git commit -m "$(cat <<'EOF'
docs: add learning doc 10 and mark Phase 3 complete in roadmap

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Self-Review (작성자 체크 완료)

- **Spec coverage**: §2 폼① = Task 4(action)+5(form/route); 폼② = Task 4(action)+6(editor). §3 기술결정(RHF/zodResolver=Task5, useActionState=Task5, useOptimistic=Task6, updateTag=Task4, service_role+session.sub=Task3/4) 전부 매핑. §4 폴더구조 = File Structure 1:1. §5 데이터흐름 = Task4 액션 + Task5/6 컴포넌트. §6 에러(ActionState·한국어·합100) = Task2/4. §7 테스트(sumWeights·evaluationFromWeight·schema) = Task1/2. §8 학습문서 = Task8. §9 DB형 미노출 = Task6 Step3(holdings.length 분기).
- **Placeholder scan**: 모든 코드 스텝 실제 코드 포함. "적절한 처리" 류 없음.
- **Type consistency**: `ActionState`(Task4) ↔ SubscriberEditForm useActionState(Task5) 일치. `updateHoldingWeightsAction` 인자 `{accountId, weights:[{holdingId,weight}]}`(Task4) ↔ editor 호출(Task6) 일치. `evaluationFromWeight(reserve,weight)`(Task1) ↔ mutations(Task3)·editor(Task6) 일치. `sumWeights`(Task1) ↔ editor total(Task6) 일치. `updateSubscriberSchema`/`UpdateSubscriberInput`(Task2) ↔ form(Task5) 일치. 배럴 export(Task4/5/6) ↔ import 경로 일치.
- **결정 근거**: 쓰기=service_role+session.sub(슬라이스2 패턴·spec§3). updateTag=read-your-writes(spec§3). RHF=실무표준(사용자 지시). DB형 계좌 편집기 미노출(spec§9).
