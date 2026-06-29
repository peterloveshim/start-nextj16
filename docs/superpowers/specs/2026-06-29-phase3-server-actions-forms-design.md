# Phase 3 — Server Actions·폼 설계 문서 (퇴직연금 데이터 변경)

> 상태: 승인됨 (2026-06-29) · 다음 단계: 구현 계획(writing-plans)
> 학습 목표: Next.js 16 + React 19 의 데이터 *변경* 흐름을 **실무 표준 패턴**으로 익힌다.
> 구조 규칙: [`docs/ARCHITECTURE.md`](../../ARCHITECTURE.md) (Feature-First, 단방향 의존)

## 1. 목적과 원칙

- **목적**: 서버 액션으로 데이터를 변경하고, 폼 검증·낙관적 UI·캐시 무효화를 **실무에서 실제로 쓰는 방식**으로 구현하며 학습한다.
- **학습 최우선**: 실무에서 가장 널리 쓰는 기술을 최대한 활용한다 — **React Hook Form + zodResolver**(클라 검증), **공유 Zod 스키마**(클라/서버 동일), **`useActionState`**(pending·에러), **`useOptimistic`**(낙관적 UI), **`updateTag`**(read-your-own-writes).
- **대상 데이터**: 인증된 가입자(김퇴직, `session.sub`)의 정보·운용상품. "본인 계좌만" RLS 강제는 슬라이스 3(범위 외) — 이 Phase 는 **서버 액션에서 `session.sub` 로 범위를 명시 제한**하여 동등 효과를 시뮬레이션한다.

## 2. 범위

### 포함
- **폼 ① 가입자 정보 수정**(이름·회사): RHF + zodResolver(클라) → Server Action(서버 Zod 재검증) → `useActionState`(pending·서버 에러·성공) → `updateTag('subscriber')`.
- **폼 ② 운용상품 비중 변경**(한 계좌의 holdings weight, 합 100%): `useOptimistic`(서버 확정 전 즉시 반영, 실패 시 롤백) → Server Action → `updateTag('accounts', 'account-{id}')`.

### 제외 (YAGNI / 후속)
- RBAC·"본인 계좌만" RLS·세션 갱신 → 슬라이스 3.
- shadcn/ui 폼 컴포넌트 도입 → 별도 UI Phase(여기선 기존 Tailwind 스타일 유지, 폼 로직 학습에 집중).
- 운용상품 추가/삭제, 계좌 개설 → 범위 외(비중 변경만).

## 3. 기술 결정 (실무 표준 채택)

| 관심사 | 채택 | 이유(실무 표준) |
|---|---|---|
| 클라 폼 상태·검증 | **React Hook Form + @hookform/resolvers(zodResolver)** | 실무 React 폼의 사실상 표준. 비제어 입력·검증·에러 표시 일괄 처리 |
| 검증 스키마 | **Zod 공유 스키마**(클라 resolver + 서버 액션 재검증) | "클라 UX + 서버 신뢰" 이중 검증의 표준 패턴 |
| 서버 액션 상태 | **`useActionState`** | React 19 표준. pending·반환 state(에러/성공)를 폼과 연결 |
| 낙관적 UI | **`useOptimistic` + `startTransition`** | React 19 표준 낙관적 업데이트 |
| 캐시 무효화 | **`updateTag`**(액션 내, read-your-own-writes) | Next 16. 사용자가 자기 변경을 *즉시* 보는 시나리오. Phase 2의 `revalidateTag(tag,'max')`(SWR·Route Handler)와 대조 |
| 쓰기 경로 | **`service_role` 클라이언트**(server-only) + 액션에서 `session.sub` 범위 제한 | A안은 `auth.uid()` RLS 부재. 슬라이스 2 INSERT와 동일 패턴. Next 문서: "모든 Server Function 에서 인증·인가 재검증" |

> 검토했으나 기각: ⓐ 클라 검증 없이 서버 Zod 만 — RHF 학습 누락(ROADMAP 스택 명시). ⓑ 쓰기에 임시 RLS update 정책(anon) — 슬라이스 2가 세운 service_role 패턴과 불일치, 덜 현실적. ⓒ `revalidatePath`/`refresh` — 태그 기반 세분 무효화(`updateTag`)가 Phase 2 캐시 설계와 일관.

## 4. 폴더 구조 (pension 도메인에 응집)

```
src/features/pension/
  schema.ts        # (신규) updateSubscriberSchema, updateWeightsSchema(합 100 .refine)
  calc.ts          # (확장) sumWeights, evaluationFromWeight — 순수, TDD
  mutations.ts     # (신규, server-only) service_role 쓰기: writeSubscriber, writeHoldingWeights
  actions.ts       # (신규, "use server") updateSubscriberAction, updateHoldingWeightsAction
  queries.ts       # (변경 없음) 읽기 전용 유지
  components/
    SubscriberEditForm.tsx     # (신규, 'use client') RHF + zodResolver + useActionState
    HoldingWeightEditor.tsx    # (신규, 'use client') useOptimistic + 합 100 표시
  index.ts         # (확장) 공개 배럴에 신규 액션·컴포넌트·schema·calc 추가
src/app/(dashboard)/
  settings/page.tsx            # (신규) 가입자 정보 수정 — 조립만(Suspense)
  accounts/[accountId]/page.tsx# (변경) 운용상품 비중 편집 섹션 추가
```

- 의존 방향 단방향 유지: `lib`(service 클라이언트)·`features/auth`(getSession) → `features/pension` → `app`.
- 외부는 `@/features/pension`·`@/features/auth` 배럴로만 import. 내부 경로 직접 참조 금지.
- `app/` 은 조립만. 액션·검증·쓰기 로직은 전부 `features/pension`.
- 쓰기는 `mutations.ts`(server-only)로 분리, 읽기 `queries.ts`(use cache)와 명확히 구분.

## 5. 데이터 흐름 (read-your-own-writes)

### 폼 ① 가입자 정보 수정
1. 클라: RHF + zodResolver 로 `{name, employer}` 검증. 통과 시 `useActionState` 의 action 호출(`startTransition`).
2. 서버 `updateSubscriberAction(prevState, formData)`: `getSession()`(미인증 → `{ ok:false, message }`), `updateSubscriberSchema.safeParse`(서버 재검증), `writeSubscriber(session.sub, …)`(service_role), **`updateTag('subscriber')`**.
3. 반환 state `{ ok:true, message:"저장되었습니다." }` → 폼이 성공 표시. `updateTag` 로 다음 렌더에서 SessionBadge/대시보드의 캐시된 `getSubscriber` 가 신선값.

### 폼 ② 운용상품 비중 변경
1. 클라: 각 holding 비중 입력. `useOptimistic` 로 입력 즉시 낙관적 반영 + 합계(%) 실시간 표시.
2. 제출 시 `startTransition` 안에서 `updateHoldingWeightsAction({accountId, weights})` 호출.
3. 서버: `getSession()` → `updateWeightsSchema.safeParse`(합 100 `.refine`) → `writeHoldingWeights(accountId, session.sub, weights)`(service_role; 해당 계좌가 본인 소유인지 `subscriber_id` 확인) → **`updateTag('accounts', 'account-{accountId}')`**.
4. 성공 시 서버 확정값으로 정합. 실패 시 `useOptimistic` 가 이전 상태로 롤백 + 에러 표시.

## 6. 에러 처리

- 서버 액션 반환 통일 형식: `type ActionState = { ok: boolean; message?: string }`. 메시지는 **한국어**.
- 모든 사용자 입력은 **서버측 Zod 재검증**(클라 검증은 UX, 신뢰 경계는 서버).
- 비중 합 ≠ 100 → 차단(`.refine`), 한국어 안내.
- 미인증/세션 만료 → 액션이 `{ ok:false }` 반환(또는 `/login` 리다이렉트). 계좌 비소유 → 거부.
- 통일 형식과 한국어 메시지는 전역 CLAUDE.md 규칙 준수.

## 7. 테스트 (Vitest 우선)

순수 로직 1순위:
- `sumWeights(holdings)` — 비중 합.
- `evaluationFromWeight(reserve, weight)` — 비중→평가액 환산(반올림).
- `updateWeightsSchema` — 합 100 통과 / 99·101 차단 / 음수·범위 차단.
- `updateSubscriberSchema` — 이름·회사 필수, 공백 trim.

액션/DB 통합은 typecheck + 런타임 확인(서버 액션은 단위 테스트 불가). `useOptimistic`/`useActionState` 동작은 런타임 스모크.

## 8. 마무리 산출물

- 학습 문서 `docs/learning/10-server-actions-forms.html`: Server Action 두 호출 방식(form action vs 함수 인자), `useActionState`·`useOptimistic` 시각화, **`updateTag` vs `revalidateTag` 대조표**, RHF+Zod 이중 검증 흐름, 서버측 auth 재검증.
- `docs/learning/index.html` 목차에 10 추가.
- `docs/ROADMAP.md` Phase 3 체크리스트 완료 갱신.

## 9. 범위 경계 (YAGNI)

- 비중 변경은 한 계좌 단위, 기존 holdings 의 weight 만 수정(추가/삭제 없음). evaluation 은 `evaluationFromWeight` 로 reserve 기준 재계산.
- **DB형 계좌는 holdings 가 빈 배열**(가입자가 직접 운용하지 않음)이므로 비중 편집기를 노출하지 않는다(DC/IRP 계좌에만). 계좌 상세 페이지에서 `holdings.length > 0` 일 때만 편집 섹션 렌더.
- 실제 매매·체결·외부 연동 없음(로컬 mock 데이터).
- RLS `auth.uid()`, RBAC, 세션 갱신 = 슬라이스 3.
