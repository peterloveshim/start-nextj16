# Mock 금융권 인증 — 슬라이스 2 (가입·본인확인·CI/DI·비대면 실명확인) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 휴대폰 본인확인(mock) → CI/DI 발급 → 비대면 실명확인 4중 2 → `/signup` 가입 → `subscribers`에 CI/DI 연결 + 자동 로그인까지의 한국 금융권 가입 플로를 로컬·가상으로 구현한다.

**Architecture:** 슬라이스 1(OIDC 로그인)의 Feature-First 구조·세션·tx-쿠키·배럴 패턴을 그대로 재사용한다. 순수 로직(CI/DI 생성·4중 2 검증)은 `server-only` 없이 Vitest로 TDD하고, 상태/쿠키/DB 접근은 `server-only` 모듈에 격리한다. 가입은 2단계(기본정보→인증번호+실명확인)로 `signup_tx` 단기 httpOnly 쿠키로 단계 간 상태를 전달하고, 통과 시 `service_role` 클라이언트로 `subscribers`에 INSERT 후 슬라이스 1의 `createSession`으로 자동 로그인한다.

**Tech Stack:** Next.js 16.2.9(App Router, cacheComponents), React 19.2.4, TypeScript strict, `jose`(세션, 슬라이스 1 재사용), `zod`(입력 검증), `node:crypto`(CI/DI 단방향 해시 시뮬), Supabase(`subscribers` 테이블 + service_role), Vitest.

## Global Constraints

- **소스 루트는 `src/`**. 도메인 코드는 `src/features/<domain>/`에 응집. `@/*` → `src/`. (AGENTS.md)
- **외부는 feature를 공개 API 배럴(`@/features/auth`, `@/features/mock-idp`)로만 import. 내부 경로 직접 참조 금지.** (슬라이스 1에서 위반→수정한 규칙. 신규 공개 심볼은 반드시 해당 feature `index.ts`에 추가.)
- **`app/`은 라우팅·조립만. 비즈니스 로직 금지.**
- **들여쓰기 2칸, 한글 주석, TypeScript strict — `any` 금지. 함수 반환 타입 명시. `null` 대신 `undefined`.** (code-style.md)
- **서버 전용 모듈 상단에 `import "server-only";`** (cookies/DB/env 접근). 순수 로직 모듈에는 넣지 않는다(Vitest 테스트 가능해야 함).
- **시크릿 커밋 금지.** `SUPABASE_SERVICE_ROLE_KEY`·`SESSION_SECRET`·`MOCK_IDP_SECRET`는 `.env.local`에만(이미 설정됨). 가상 상수(`MOCK_CI_NATIONAL_KEY` 등 — 실제 시크릿 아님, 로컬·가상)는 코드에 둬도 된다.
- **사용자 에러 메시지는 한국어.** 통일 응답: 성공 `{ data, message? }`, 에러 `{ error, code? }`(Route Handler 한정).
- **`redirect()`는 `NEXT_REDIRECT`를 throw하므로 try/catch로 감싸지 않는다.** (슬라이스 1 교훈) 검증/DB 작업과 분리하고 마지막에 한 번 호출.
- **조작된 쿠키 방어: `JSON.parse(쿠키)`는 반드시 try/catch로 감싸 실패 시 안전 종료.** (슬라이스 1 `oidc_tx` Important 픽스와 동일 형태)
- **커밋 트레일러 필수:** 매 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>` 한 줄.
- **검증 명령:** 코드 변경 후 `pnpm typecheck && pnpm lint`. 프리렌더/PPR 영향 시 `pnpm build`. 순수 로직은 `pnpm test`.

## 범위 경계 (중요 — 사용자에게 확인됨)

- **이번 슬라이스 2 포함**: 가입(`/signup`) · 휴대폰 본인확인(mock) · CI/DI 발급(`ci.ts`) · 비대면 실명확인 4중 2(`verification.ts`) · `subscribers`에 CI/DI 연결 · 가입 후 자동 로그인.
- **제외 → 슬라이스 3(후속)**: **RBAC(가입자/관리자 권한 분리)**, **"본인 계좌만 조회"(서버측 `subscriber_id` 필터 + 캐시된 `getAccounts`를 per-subscriber로 재설계)**, 세션 갱신, FIDO/2채널. spec §2 "제외" 및 §6 RLS 정직성 참조. ROADMAP의 Phase 4 체크리스트에서 이 두 항목이 "슬라이스 2"로 표기된 부분은 Task 10에서 "슬라이스 3"으로 정정한다.

## File Structure

**생성:**
- `src/features/mock-idp/ci.ts` — CI/DI 단방향 해시 생성(순수). 본인확인기관 흉내.
- `src/features/mock-idp/ci.test.ts`
- `src/features/auth/verification.ts` — 비대면 실명확인 4중 2 순수 검증 로직.
- `src/features/auth/verification.test.ts`
- `src/features/auth/identity.ts` — 휴대폰 인증번호 발급/검증(in-memory) + CI/DI 발급 오케스트레이션(server-only).
- `src/features/auth/identity.test.ts`
- `src/features/auth/schema.test.ts` — 가입 스키마 파싱 테스트.
- `src/lib/supabase/service.ts` — `service_role` 관리자 클라이언트(server-only, RLS 우회).
- `src/features/auth/components/SignupStartForm.tsx` — 1단계 폼(이름·휴대폰·회사).
- `src/features/auth/components/SignupVerifyForm.tsx` — 2단계 폼(인증번호·4중 2 체크박스).
- `src/features/auth/components/SignupFlow.tsx` — searchParams/쿠키 읽어 단계 분기(server async).
- `src/app/(auth)/signup/page.tsx` — 가입 라우트(조립만, Suspense).
- `docs/learning/09-mock-fintech-signup.html` — 학습 문서.

**수정:**
- `src/features/auth/constants.ts` — `SIGNUP_TX_COOKIE`, `MOCK_CI_NATIONAL_KEY`, `RP_SERVICE_CODE` 추가.
- `src/features/auth/schema.ts` — `signupStartSchema`, `signupCompleteSchema` 추가.
- `src/features/auth/queries.ts` — `findSubscriberByDi`, `insertSubscriber` 추가.
- `src/features/auth/actions.ts` — `startSignupAction`, `completeSignupAction` 추가.
- `src/features/auth/index.ts` — 신규 공개 심볼 배럴 추가.
- `src/features/mock-idp/index.ts` — `generateCi`, `generateDi` 배럴 추가.
- `src/app/(auth)/login/page.tsx` — `/signup`로 가는 링크 추가.
- `src/types/supabase.ts` — `subscribers.di` 컬럼 반영(재생성).
- `docs/learning/index.html` — 목차에 09 추가.
- `docs/ROADMAP.md` — Phase 4 슬라이스 2 체크 + 슬라이스 3 경계 정정 + 진행현황.

**변경 없음(확인만):** `src/proxy.ts` — `matcher: ["/", "/accounts/:path*"]`이라 `/signup`은 비보호(공개). 변경 불필요.

---

## Task 1: DB — `subscribers.di` 컬럼 추가 + 타입 재생성

**Files:**
- DB: Supabase 클라우드 마이그레이션(`subscribers` 테이블)
- Modify: `src/types/supabase.ts` (재생성)

**Interfaces:**
- Produces: `subscribers` 테이블에 `di text` 컬럼(unique, nullable). `Database["public"]["Tables"]["subscribers"]["Insert"]`에 `di?: string | null` 포함.

- [ ] **Step 1: 현재 스키마 확인**

`mcp__supabase__list_tables` (schemas: `["public"]`)로 `subscribers`에 `ci` 컬럼이 있고 `di`는 없음을 확인.
Expected: `ci text` 존재, `di` 없음.

- [ ] **Step 2: 마이그레이션 적용**

`mcp__supabase__apply_migration` (project_id `tlruulznrzdccmrplcjf`):
- name: `add_di_to_subscribers`
- query:
```sql
-- DI(서비스 내 중복가입 확인용) 컬럼. CI 와 달리 서비스마다 다른 값.
alter table public.subscribers add column di text;
-- 동일인 중복가입 차단(서비스 내 유일). 기존 행은 null 허용(여러 null 가능).
create unique index subscribers_di_key on public.subscribers (di);
```

- [ ] **Step 3: 적용 확인**

`mcp__supabase__list_tables`로 `di` 컬럼 존재 확인.
Expected: `di text` nullable.

- [ ] **Step 4: 타입 재생성**

`mcp__supabase__generate_typescript_types` (project_id `tlruulznrzdccmrplcjf`) 결과를 `src/types/supabase.ts`에 덮어쓴다. `subscribers` Row/Insert/Update에 `di: string | null` / `di?: string | null`이 포함됐는지 확인.

- [ ] **Step 5: 타입 검사**

Run: `pnpm typecheck`
Expected: PASS (기존 코드 영향 없음 — `di`는 신규 옵션 컬럼).

- [ ] **Step 6: Commit**

```bash
git add src/types/supabase.ts
git commit -m "$(cat <<'EOF'
feat: add di column to subscribers for duplicate-signup check

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: `ci.ts` — CI/DI 생성(순수, TDD)

**Files:**
- Create: `src/features/mock-idp/ci.ts`
- Test: `src/features/mock-idp/ci.test.ts`
- Modify: `src/features/mock-idp/index.ts`

**Interfaces:**
- Produces:
  - `generateCi(identity: { name: string; phone: string }, nationalKey: string): string` — 결정적, `CI-` 접두.
  - `generateDi(ci: string, serviceCode: string): string` — 결정적, `DI-` 접두.
  - 배럴 `@/features/mock-idp`에서 두 함수 export.

- [ ] **Step 1: 실패 테스트 작성**

Create `src/features/mock-idp/ci.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import { generateCi, generateDi } from "./ci";

const KEY = "TEST-NATIONAL-KEY";
const person = { name: "김퇴직", phone: "01012345678" };

describe("generateCi", () => {
  it("같은 사람·같은 키는 항상 동일한 CI (결정적)", () => {
    expect(generateCi(person, KEY)).toBe(generateCi(person, KEY));
  });

  it("휴대폰이 다르면 CI 가 다르다", () => {
    const other = generateCi({ name: "김퇴직", phone: "01099998888" }, KEY);
    expect(generateCi(person, KEY)).not.toBe(other);
  });

  it("CI- 접두로 시작한다", () => {
    expect(generateCi(person, KEY).startsWith("CI-")).toBe(true);
  });
});

describe("generateDi", () => {
  it("같은 CI·같은 서비스코드는 동일한 DI (결정적)", () => {
    const ci = generateCi(person, KEY);
    expect(generateDi(ci, "svc-A")).toBe(generateDi(ci, "svc-A"));
  });

  it("같은 CI 라도 서비스코드가 다르면 DI 가 다르다 (상호 추적 방지)", () => {
    const ci = generateCi(person, KEY);
    expect(generateDi(ci, "svc-A")).not.toBe(generateDi(ci, "svc-B"));
  });

  it("DI- 접두로 시작한다", () => {
    const ci = generateCi(person, KEY);
    expect(generateDi(ci, "svc-A").startsWith("DI-")).toBe(true);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `pnpm test src/features/mock-idp/ci.test.ts`
Expected: FAIL ("Cannot find module './ci'").

- [ ] **Step 3: 구현**

Create `src/features/mock-idp/ci.ts`:
```ts
import { createHash } from "node:crypto";

// 가상 연계정보 생성기(본인확인기관 흉내). 실제 CI 는 주민번호+국가 연계키의
// 단방향 해시지만, 학습용 mock 은 이름+휴대폰+국가키로 결정적 해시한다.
// 동일인(같은 입력) → 동일 CI. 단방향이라 역산 불가(해시).
export function generateCi(
  identity: { name: string; phone: string },
  nationalKey: string,
): string {
  const digest = createHash("sha256")
    .update(`${identity.name}|${identity.phone}|${nationalKey}`)
    .digest("base64url");
  return `CI-${digest.slice(0, 40)}`;
}

// DI 는 CI 를 서비스코드로 한 번 더 해시한다. 같은 사람이라도 서비스마다
// DI 가 달라 서비스 간 사용자 상호 추적을 막는다(서비스 내 중복가입만 확인).
export function generateDi(ci: string, serviceCode: string): string {
  const digest = createHash("sha256")
    .update(`${ci}|${serviceCode}`)
    .digest("base64url");
  return `DI-${digest.slice(0, 40)}`;
}
```

- [ ] **Step 4: 배럴 export 추가**

Modify `src/features/mock-idp/index.ts` — 마지막 줄에 추가:
```ts
export { generateCi, generateDi } from "./ci";
```

- [ ] **Step 5: 통과 확인**

Run: `pnpm test src/features/mock-idp/ci.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 6: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/features/mock-idp/ci.ts src/features/mock-idp/ci.test.ts src/features/mock-idp/index.ts
git commit -m "$(cat <<'EOF'
feat: add mock CI/DI generation (one-way hash)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: `verification.ts` — 비대면 실명확인 4중 2(순수, TDD)

**Files:**
- Create: `src/features/auth/verification.ts`
- Test: `src/features/auth/verification.test.ts`
- Modify: `src/features/auth/index.ts`

**Interfaces:**
- Produces:
  - `VERIFICATION_CHANNELS: readonly ["idCard","videoCall","microDeposit","accessMedia"]`
  - `type VerificationChannel = (typeof VERIFICATION_CHANNELS)[number]`
  - `REQUIRED_CHANNEL_COUNT = 2`
  - `countVerifiedChannels(selected: VerificationChannel[]): number` — 유효·중복제거 개수.
  - `isIdentityVerified(selected: VerificationChannel[]): boolean` — `>= 2`.
  - 배럴에서 `VERIFICATION_CHANNELS`, `VerificationChannel`(타입), `countVerifiedChannels`, `isIdentityVerified` export.

- [ ] **Step 1: 실패 테스트 작성**

Create `src/features/auth/verification.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import {
  countVerifiedChannels,
  isIdentityVerified,
} from "./verification";

describe("isIdentityVerified (4중 2)", () => {
  it("0개 충족 → 차단", () => {
    expect(isIdentityVerified([])).toBe(false);
  });

  it("1개 충족 → 차단", () => {
    expect(isIdentityVerified(["idCard"])).toBe(false);
  });

  it("2개 충족 → 통과", () => {
    expect(isIdentityVerified(["idCard", "videoCall"])).toBe(true);
  });

  it("4개 충족 → 통과", () => {
    expect(
      isIdentityVerified([
        "idCard",
        "videoCall",
        "microDeposit",
        "accessMedia",
      ]),
    ).toBe(true);
  });

  it("같은 채널 2번은 1개로 친다 → 차단", () => {
    expect(countVerifiedChannels(["idCard", "idCard"])).toBe(1);
    expect(isIdentityVerified(["idCard", "idCard"])).toBe(false);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `pnpm test src/features/auth/verification.test.ts`
Expected: FAIL ("Cannot find module './verification'").

- [ ] **Step 3: 구현**

Create `src/features/auth/verification.ts`:
```ts
// 비대면 실명확인 채널(4종). 최소 2종 충족해야 통과(이른바 '4중 2').
export const VERIFICATION_CHANNELS = [
  "idCard", // 신분증 사본 제출
  "videoCall", // 영상통화 확인
  "microDeposit", // 기존 계좌 1원(소액) 이체 인증
  "accessMedia", // 접근매체(보안카드/OTP) 확인
] as const;

export type VerificationChannel = (typeof VERIFICATION_CHANNELS)[number];

export const REQUIRED_CHANNEL_COUNT = 2;

// 선택 채널 중 유효한 것만 중복 제거하여 센다.
export function countVerifiedChannels(
  selected: VerificationChannel[],
): number {
  const valid = new Set(
    selected.filter((c) => VERIFICATION_CHANNELS.includes(c)),
  );
  return valid.size;
}

// 4중 2 충족 여부.
export function isIdentityVerified(selected: VerificationChannel[]): boolean {
  return countVerifiedChannels(selected) >= REQUIRED_CHANNEL_COUNT;
}
```

- [ ] **Step 4: 배럴 export 추가**

Modify `src/features/auth/index.ts` — 적절한 위치에 추가:
```ts
export {
  VERIFICATION_CHANNELS,
  countVerifiedChannels,
  isIdentityVerified,
} from "./verification";
export type { VerificationChannel } from "./verification";
```

- [ ] **Step 5: 통과 확인**

Run: `pnpm test src/features/auth/verification.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 6: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/features/auth/verification.ts src/features/auth/verification.test.ts src/features/auth/index.ts
git commit -m "$(cat <<'EOF'
feat: add non-face-to-face identity verification (2-of-4)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: `identity.ts` — 휴대폰 본인확인 + CI/DI 발급(server-only, TDD)

**Files:**
- Create: `src/features/auth/identity.ts`
- Test: `src/features/auth/identity.test.ts`
- Modify: `src/features/auth/constants.ts`

**Interfaces:**
- Consumes: `generateCi`, `generateDi` from `@/features/mock-idp` (Task 2). `MOCK_CI_NATIONAL_KEY`, `RP_SERVICE_CODE` from `./constants` (이 태스크에서 추가).
- Produces (server-only 모듈이지만 vitest의 `server-only` 스텁으로 테스트 가능):
  - `issuePhoneCode(phone: string): string` — 6자리 코드 발급(in-memory), 코드 반환.
  - `getPendingPhoneCode(phone: string): string | undefined` — 미사용 발급 코드(개발용 노출).
  - `verifyPhoneCode(phone: string, code: string): boolean` — 일치+미사용이면 소비 후 true.
  - `issueIdentityCredentials(identity: { name: string; phone: string }): { ci: string; di: string }`.

- [ ] **Step 1: 상수 추가**

Modify `src/features/auth/constants.ts` — 파일 끝에 추가:
```ts
// 가입 1→2단계 상태 전달용 단기 httpOnly 쿠키.
export const SIGNUP_TX_COOKIE = "signup_tx";

// 본인확인기관 가상 '국가 연계키'(CI 생성용). 실제 시크릿 아님 — 로컬·가상이라 커밋 가능.
export const MOCK_CI_NATIONAL_KEY = "MOCK-NATIONAL-CI-KEY-2026";
// 우리 서비스 식별 코드(서비스별 DI 분기).
export const RP_SERVICE_CODE = "retirement-dashboard";
```

- [ ] **Step 2: 실패 테스트 작성**

Create `src/features/auth/identity.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import {
  getPendingPhoneCode,
  issueIdentityCredentials,
  issuePhoneCode,
  verifyPhoneCode,
} from "./identity";

describe("휴대폰 인증번호", () => {
  it("발급한 코드는 getPendingPhoneCode 로 조회된다(개발용 노출)", () => {
    const code = issuePhoneCode("01000000001");
    expect(getPendingPhoneCode("01000000001")).toBe(code);
  });

  it("일치하는 코드는 검증 통과", () => {
    const code = issuePhoneCode("01000000002");
    expect(verifyPhoneCode("01000000002", code)).toBe(true);
  });

  it("틀린 코드는 실패", () => {
    issuePhoneCode("01000000003");
    expect(verifyPhoneCode("01000000003", "000000")).toBe(false);
  });

  it("이미 검증된 코드는 재사용 불가(단일사용)", () => {
    const code = issuePhoneCode("01000000004");
    expect(verifyPhoneCode("01000000004", code)).toBe(true);
    expect(verifyPhoneCode("01000000004", code)).toBe(false);
    expect(getPendingPhoneCode("01000000004")).toBeUndefined();
  });
});

describe("issueIdentityCredentials", () => {
  it("CI/DI 를 발급하고 결정적이다", () => {
    const a = issueIdentityCredentials({ name: "김퇴직", phone: "01055556666" });
    const b = issueIdentityCredentials({ name: "김퇴직", phone: "01055556666" });
    expect(a.ci.startsWith("CI-")).toBe(true);
    expect(a.di.startsWith("DI-")).toBe(true);
    expect(a).toEqual(b);
  });
});
```

- [ ] **Step 3: 실패 확인**

Run: `pnpm test src/features/auth/identity.test.ts`
Expected: FAIL ("Cannot find module './identity'").

- [ ] **Step 4: 구현**

Create `src/features/auth/identity.ts`:
```ts
import "server-only";

import { generateCi, generateDi } from "@/features/mock-idp";

import { MOCK_CI_NATIONAL_KEY, RP_SERVICE_CODE } from "./constants";

// Mock 본인확인기관. 휴대폰 인증번호 발급/검증은 in-memory(외부기관 내부 데이터라 가상).
// 프로세스 재시작 시 리셋. auth↔mock-idp 는 feature 레벨에서 의도적 양방향이지만
// 모듈 그래프는 무순환(constants 와 ci 가 서로를 import 하지 않음). 배럴 경유 import 유지.

type PhoneCodeRecord = { code: string; used: boolean };
const phoneCodes = new Map<string, PhoneCodeRecord>();

// 6자리 인증번호 발급(SMS 시뮬). 학습 가시성을 위해 호출자에게 코드를 그대로 돌려준다.
export function issuePhoneCode(phone: string): string {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  phoneCodes.set(phone, { code, used: false });
  return code;
}

// 아직 검증되지 않은 발급 코드(가입 화면에 '개발용'으로 노출). 없으면 undefined.
export function getPendingPhoneCode(phone: string): string | undefined {
  const rec = phoneCodes.get(phone);
  return rec && !rec.used ? rec.code : undefined;
}

// 인증번호 검증(단일사용). 일치+미사용이면 소비 후 true.
export function verifyPhoneCode(phone: string, code: string): boolean {
  const rec = phoneCodes.get(phone);
  if (!rec || rec.used) return false;
  if (rec.code !== code) return false;
  rec.used = true;
  return true;
}

// 본인확인 통과 후 연계정보(CI/DI) 발급. ci.ts(mock-idp)에 국가키/서비스코드를 주입한다.
export function issueIdentityCredentials(identity: {
  name: string;
  phone: string;
}): { ci: string; di: string } {
  const ci = generateCi(identity, MOCK_CI_NATIONAL_KEY);
  const di = generateDi(ci, RP_SERVICE_CODE);
  return { ci, di };
}
```

- [ ] **Step 5: 통과 확인**

Run: `pnpm test src/features/auth/identity.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 6: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/features/auth/identity.ts src/features/auth/identity.test.ts src/features/auth/constants.ts
git commit -m "$(cat <<'EOF'
feat: add mock phone verification and CI/DI issuance

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: `schema.ts` — 가입 입력 스키마(Zod, TDD)

**Files:**
- Modify: `src/features/auth/schema.ts`
- Test: `src/features/auth/schema.test.ts` (생성)

**Interfaces:**
- Produces:
  - `signupStartSchema` — `{ name: string(min1); phone: /^010\d{8}$/; employer: string(min1) }`
  - `signupCompleteSchema` — `{ code: /^\d{6}$/ }`
  - `type SignupStartInput = z.infer<typeof signupStartSchema>`

- [ ] **Step 1: 실패 테스트 작성**

Create `src/features/auth/schema.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import { signupCompleteSchema, signupStartSchema } from "./schema";

describe("signupStartSchema", () => {
  it("정상 입력 통과", () => {
    const r = signupStartSchema.safeParse({
      name: "김퇴직",
      phone: "01012345678",
      employer: "퇴직연금㈜",
    });
    expect(r.success).toBe(true);
  });

  it("휴대폰 형식 위반 거부", () => {
    const r = signupStartSchema.safeParse({
      name: "김퇴직",
      phone: "010-1234",
      employer: "퇴직연금㈜",
    });
    expect(r.success).toBe(false);
  });

  it("빈 이름 거부", () => {
    const r = signupStartSchema.safeParse({
      name: "",
      phone: "01012345678",
      employer: "퇴직연금㈜",
    });
    expect(r.success).toBe(false);
  });
});

describe("signupCompleteSchema", () => {
  it("6자리 숫자 코드 통과", () => {
    expect(signupCompleteSchema.safeParse({ code: "123456" }).success).toBe(
      true,
    );
  });

  it("6자리 아닌 코드 거부", () => {
    expect(signupCompleteSchema.safeParse({ code: "12ab" }).success).toBe(
      false,
    );
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `pnpm test src/features/auth/schema.test.ts`
Expected: FAIL ("signupStartSchema is not exported" / undefined).

- [ ] **Step 3: 구현**

Modify `src/features/auth/schema.ts` — `loginSchema` 아래에 추가:
```ts
// 가입 1단계: 기본 정보 + 휴대폰.
export const signupStartSchema = z.object({
  name: z.string().trim().min(1, "이름을 입력하세요."),
  phone: z
    .string()
    .trim()
    .regex(/^010\d{8}$/, "휴대폰 번호는 010 으로 시작하는 11자리입니다."),
  employer: z.string().trim().min(1, "회사명을 입력하세요."),
});

// 가입 2단계: 인증번호(6자리). 실명확인 채널은 액션에서 별도 검증.
export const signupCompleteSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "인증번호 6자리를 입력하세요."),
});

export type SignupStartInput = z.infer<typeof signupStartSchema>;
```

- [ ] **Step 4: 통과 확인**

Run: `pnpm test src/features/auth/schema.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/features/auth/schema.ts src/features/auth/schema.test.ts
git commit -m "$(cat <<'EOF'
feat: add signup zod schemas

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: `service.ts` + queries — DI 중복확인·가입자 INSERT(server-only)

**Files:**
- Create: `src/lib/supabase/service.ts`
- Modify: `src/features/auth/queries.ts`

**Interfaces:**
- Consumes: `Database` from `@/types/supabase` (Task 1에서 `di` 포함).
- Produces:
  - `createServiceClient(): SupabaseClient<Database>` (from `service.ts`).
  - `findSubscriberByDi(di: string): Promise<{ id: string } | undefined>`
  - `insertSubscriber(input: { name: string; employer: string; ci: string; di: string }): Promise<{ id: string; name: string }>`

> DB 통합이라 단위 테스트는 두지 않는다(라이브 DB 의존). 검증은 typecheck + Task 9의 런타임 스모크.

- [ ] **Step 1: service 클라이언트 작성**

Create `src/lib/supabase/service.ts`:
```ts
import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/supabase";

// 관리자(service_role) 클라이언트 — RLS 우회. 서버 전용. 절대 클라이언트 번들 노출 금지.
// 가입 INSERT 처럼 '인증 전 권한 작업'에만 사용한다(CLAUDE.md: 관리자 작업은 service_role).
export function createServiceClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
```

- [ ] **Step 2: queries 추가**

Modify `src/features/auth/queries.ts` — import 추가(상단 `createServerClient` import 아래):
```ts
import { createServiceClient } from "@/lib/supabase/service";
```
파일 끝에 함수 추가:
```ts
// DI 로 기존 가입자 조회(서비스 내 중복가입 차단용). 관리자 권한으로 조회.
export async function findSubscriberByDi(
  di: string,
): Promise<{ id: string } | undefined> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id")
    .eq("di", di)
    .maybeSingle();

  if (error) throw new Error(`중복가입 확인 실패: ${error.message}`);
  return data ? { id: data.id } : undefined;
}

// 신규 가입자 INSERT(관리자 권한 — service_role, RLS 우회). 서버 전용.
export async function insertSubscriber(input: {
  name: string;
  employer: string;
  ci: string;
  di: string;
}): Promise<{ id: string; name: string }> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("subscribers")
    .insert({
      name: input.name,
      employer: input.employer,
      ci: input.ci,
      di: input.di,
    })
    .select("id, name")
    .single();

  if (error) throw new Error(`가입자 등록 실패: ${error.message}`);
  return { id: data.id, name: data.name };
}
```

- [ ] **Step 3: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/supabase/service.ts src/features/auth/queries.ts
git commit -m "$(cat <<'EOF'
feat: add service-role client and subscriber insert/di-lookup queries

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: `actions.ts` — 가입 Server Actions + 배럴

**Files:**
- Modify: `src/features/auth/actions.ts`
- Modify: `src/features/auth/index.ts`

**Interfaces:**
- Consumes: `signupStartSchema`/`signupCompleteSchema`(Task 5), `issuePhoneCode`/`verifyPhoneCode`/`issueIdentityCredentials`(Task 4), `VERIFICATION_CHANNELS`/`countVerifiedChannels`/`VerificationChannel`(Task 3), `findSubscriberByDi`/`insertSubscriber`(Task 6), `createSession`(슬라이스 1), `SIGNUP_TX_COOKIE`(Task 4), `REQUIRED_CHANNEL_COUNT`(Task 3).
- Produces (배럴 export):
  - `startSignupAction(formData: FormData): Promise<void>`
  - `completeSignupAction(formData: FormData): Promise<void>`

- [ ] **Step 1: 구현 — actions 추가**

Modify `src/features/auth/actions.ts`. 상단 import 블록에 추가(import 순서 규칙 준수 — 외부 → 내부):
```ts
import { cookies } from "next/headers";
```
(기존 `import { redirect } from "next/navigation";` 유지)
내부 import 추가:
```ts
import { SIGNUP_TX_COOKIE } from "./constants";
import {
  issueIdentityCredentials,
  issuePhoneCode,
  verifyPhoneCode,
} from "./identity";
import { createSession } from "./session";
import { signupCompleteSchema, signupStartSchema } from "./schema";
import {
  countVerifiedChannels,
  REQUIRED_CHANNEL_COUNT,
  VERIFICATION_CHANNELS,
  type VerificationChannel,
} from "./verification";
import { findSubscriberByDi, insertSubscriber } from "./queries";
```
(기존 `import { clearSession } from "./session";`는 위 `createSession` 줄에 합쳐 `import { createSession, clearSession } from "./session";`로 정리)

파일 끝에 액션 추가:
```ts
// 가입 1단계: 기본정보 검증 → 인증번호 발급 → tx 쿠키 저장 → 인증 단계로 이동.
export async function startSignupAction(formData: FormData): Promise<void> {
  const parsed = signupStartSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    employer: formData.get("employer"),
  });
  if (!parsed.success) redirect("/signup?error=input");

  // 인증번호 발급(개발용으로 verify 화면에 노출됨).
  issuePhoneCode(parsed.data.phone);

  const cookieStore = await cookies();
  cookieStore.set(SIGNUP_TX_COOKIE, JSON.stringify(parsed.data), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600, // 10분
  });
  redirect("/signup?step=verify");
}

// 가입 2단계: tx 복원 → 인증번호 검증 → 4중 2 → CI/DI 발급 → 중복확인 → INSERT → 자동 로그인.
export async function completeSignupAction(formData: FormData): Promise<void> {
  const cookieStore = await cookies();
  const tx = cookieStore.get(SIGNUP_TX_COOKIE)?.value;
  if (!tx) redirect("/signup?error=expired");

  // 조작된 tx 쿠키 방어: 파싱 실패 시 안전 종료(redirect 는 catch 밖에서).
  let info: { name: string; phone: string; employer: string } | undefined;
  try {
    info = JSON.parse(tx) as { name: string; phone: string; employer: string };
  } catch {
    info = undefined;
  }
  if (!info) redirect("/signup?error=expired");

  const parsed = signupCompleteSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) redirect("/signup?step=verify&error=code");

  if (!verifyPhoneCode(info.phone, parsed.data.code)) {
    redirect("/signup?step=verify&error=code");
  }

  // 체크된 실명확인 채널만 유효값으로 필터.
  const channels = formData
    .getAll("channels")
    .map(String)
    .filter((c): c is VerificationChannel =>
      (VERIFICATION_CHANNELS as readonly string[]).includes(c),
    );
  if (countVerifiedChannels(channels) < REQUIRED_CHANNEL_COUNT) {
    redirect("/signup?step=verify&error=verify");
  }

  const { ci, di } = issueIdentityCredentials({
    name: info.name,
    phone: info.phone,
  });

  // 서비스 내 중복가입(DI) 차단.
  const existing = await findSubscriberByDi(di);
  if (existing) redirect("/signup?step=verify&error=dup");

  const subscriber = await insertSubscriber({
    name: info.name,
    employer: info.employer,
    ci,
    di,
  });

  cookieStore.delete(SIGNUP_TX_COOKIE);
  await createSession({ sub: subscriber.id, ci, name: subscriber.name });
  redirect("/");
}
```

> 주의: `redirect()`는 `never`를 반환(`NEXT_REDIRECT` throw)하므로 위 `if (...) redirect(...)` 뒤 코드는 실행되지 않으며 TS 가 `parsed.data`/`info`를 정상 narrowing 한다. DB 호출(`findSubscriberByDi`/`insertSubscriber`)은 try/catch로 감싸지 않는다(redirect 삼킴 방지). DB 예외는 Next 기본 에러 경계로 전파.

- [ ] **Step 2: 배럴 export 추가**

Modify `src/features/auth/index.ts` — `loginAction, logoutAction` export 줄을 확장:
```ts
export {
  loginAction,
  logoutAction,
  startSignupAction,
  completeSignupAction,
} from "./actions";
```

- [ ] **Step 3: 타입·린트**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/features/auth/actions.ts src/features/auth/index.ts
git commit -m "$(cat <<'EOF'
feat: add signup server actions (phone verify, 2-of-4, CI/DI, auto-login)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 8: 가입 UI — `SignupFlow`/폼 컴포넌트 + `/signup` 라우트 + 로그인 링크

**Files:**
- Create: `src/features/auth/components/SignupStartForm.tsx`
- Create: `src/features/auth/components/SignupVerifyForm.tsx`
- Create: `src/features/auth/components/SignupFlow.tsx`
- Create: `src/app/(auth)/signup/page.tsx`
- Modify: `src/features/auth/index.ts`
- Modify: `src/app/(auth)/login/page.tsx`

**Interfaces:**
- Consumes: `startSignupAction`/`completeSignupAction`(Task 7), `getPendingPhoneCode`(Task 4), `SIGNUP_TX_COOKIE`(Task 4), `VERIFICATION_CHANNELS`(Task 3).
- Produces (배럴 export): `SignupFlow`.

- [ ] **Step 1: 1단계 폼 컴포넌트**

Create `src/features/auth/components/SignupStartForm.tsx`:
```tsx
import { startSignupAction } from "@/features/auth";

type SignupStartFormProps = { error?: string };

// 가입 1단계: 기본 정보 + 휴대폰. Server Component + form action.
export function SignupStartForm({
  error,
}: SignupStartFormProps): React.ReactElement {
  return (
    <form action={startSignupAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        이름
        <input
          name="name"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        휴대폰 번호 (예: 01012345678)
        <input
          name="phone"
          inputMode="numeric"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        회사명
        <input
          name="employer"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      {error === "input" && (
        <p className="text-sm text-red-600">입력값을 다시 확인하세요.</p>
      )}
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        휴대폰 인증번호 받기 (가상)
      </button>
    </form>
  );
}
```

- [ ] **Step 2: 2단계 폼 컴포넌트**

Create `src/features/auth/components/SignupVerifyForm.tsx`:
```tsx
import { completeSignupAction } from "@/features/auth";

type SignupVerifyFormProps = { devCode?: string; error?: string };

// 비대면 실명확인 채널 라벨(4종). 최소 2개 체크해야 통과.
const CHANNELS: { value: string; label: string }[] = [
  { value: "idCard", label: "신분증 사본 제출" },
  { value: "videoCall", label: "영상통화 확인" },
  { value: "microDeposit", label: "기존 계좌 1원 이체 인증" },
  { value: "accessMedia", label: "접근매체(보안카드/OTP) 확인" },
];

const ERROR_MESSAGE: Record<string, string> = {
  code: "인증번호가 올바르지 않습니다.",
  verify: "비대면 실명확인은 최소 2가지를 충족해야 합니다.",
  dup: "이미 가입된 사용자입니다.",
  expired: "인증 시간이 만료되었습니다. 처음부터 다시 진행하세요.",
};

// 가입 2단계: 인증번호 + 비대면 실명확인(4중 2). Server Component + form action.
export function SignupVerifyForm({
  devCode,
  error,
}: SignupVerifyFormProps): React.ReactElement {
  return (
    <form action={completeSignupAction} className="flex flex-col gap-4">
      {devCode && (
        <p className="rounded-lg bg-black/5 px-3 py-2 text-sm dark:bg-white/10">
          개발용 인증번호: <strong>{devCode}</strong>
        </p>
      )}
      <label className="flex flex-col gap-1 text-sm">
        인증번호 6자리
        <input
          name="code"
          inputMode="numeric"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">
          비대면 실명확인 (2가지 이상 선택)
        </legend>
        {CHANNELS.map((c) => (
          <label key={c.value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="channels" value={c.value} />
            {c.label}
          </label>
        ))}
      </fieldset>
      {error && ERROR_MESSAGE[error] && (
        <p className="text-sm text-red-600">{ERROR_MESSAGE[error]}</p>
      )}
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        가입 완료
      </button>
    </form>
  );
}
```

- [ ] **Step 3: 단계 분기 컴포넌트(쿠키/searchParams 읽기)**

Create `src/features/auth/components/SignupFlow.tsx`:
```tsx
import { cookies } from "next/headers";

import { SIGNUP_TX_COOKIE } from "../constants";
import { getPendingPhoneCode } from "../identity";

import { SignupStartForm } from "./SignupStartForm";
import { SignupVerifyForm } from "./SignupVerifyForm";

type SignupFlowProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// 가입 단계 분기. cacheComponents 전역 활성이므로 page 의 <Suspense> 안쪽에서 실행된다.
// (cookies()/searchParams 접근 = 동적). 비즈니스 로직은 feature 가 소유(app 은 조립만).
export async function SignupFlow({
  searchParams,
}: SignupFlowProps): Promise<React.ReactElement> {
  const sp = await searchParams;
  const step = typeof sp.step === "string" ? sp.step : undefined;
  const error = typeof sp.error === "string" ? sp.error : undefined;

  if (step === "verify") {
    const cookieStore = await cookies();
    const tx = cookieStore.get(SIGNUP_TX_COOKIE)?.value;
    let phone: string | undefined;
    try {
      phone = tx ? (JSON.parse(tx) as { phone: string }).phone : undefined;
    } catch {
      phone = undefined;
    }
    const devCode = phone ? getPendingPhoneCode(phone) : undefined;
    return <SignupVerifyForm devCode={devCode} error={error} />;
  }

  return <SignupStartForm error={error} />;
}
```

- [ ] **Step 4: 배럴 export 추가**

Modify `src/features/auth/index.ts` — UI 컴포넌트 섹션에 추가:
```ts
export { SignupFlow } from "./components/SignupFlow";
```

- [ ] **Step 5: `/signup` 라우트(조립만)**

Create `src/app/(auth)/signup/page.tsx`:
```tsx
import { Suspense } from "react";

import { SignupFlow } from "@/features/auth";

// 가입 화면. (auth) route group. 조립만 — 단계 분기/검증은 SignupFlow(feature)가 담당.
export default function SignupPage(props: PageProps<"/signup">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">가입하기</h1>
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          휴대폰 본인확인과 비대면 실명확인으로 가입합니다 (가상).
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-black/60">불러오는 중…</p>}>
        <SignupFlow searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
```

- [ ] **Step 6: 로그인 화면에 가입 링크 추가**

Modify `src/app/(auth)/login/page.tsx` — `<LoginButtons />` 아래에 추가:
```tsx
      <p className="text-center text-sm text-black/60 dark:text-white/60">
        아직 가입하지 않으셨나요?{" "}
        <a href="/signup" className="underline">
          가입하기
        </a>
      </p>
```

- [ ] **Step 7: 빌드 검증(PPR/프리렌더 게이트)**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: PASS. `/signup` 라우트가 빌드 요약에 나타나고 프리렌더 위반(동적 접근을 Suspense 밖에서) 없음.

- [ ] **Step 8: Commit**

```bash
git add src/features/auth/components/SignupStartForm.tsx src/features/auth/components/SignupVerifyForm.tsx src/features/auth/components/SignupFlow.tsx src/features/auth/index.ts "src/app/(auth)/signup/page.tsx" "src/app/(auth)/login/page.tsx"
git commit -m "$(cat <<'EOF'
feat: add signup UI (two-step flow) and login link

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 9: 전체 검증 — 단위/타입/린트/빌드 + 런타임 스모크

**Files:** (검증 전용 — 코드 변경 없음. 발견 시 해당 태스크 수정)

> 가입 로직은 Server Action 이라 슬라이스 1처럼 curl 로 직접 호출할 수 없다(액션 ID 암호화). 자동 게이트는 단위 테스트+빌드, 런타임은 브라우저 스모크로 확인한다.

- [ ] **Step 1: 전체 단위 테스트**

Run: `pnpm test`
Expected: PASS. 슬라이스 1(11) + 슬라이스 2 신규(ci 6 + verification 5 + identity 5 + schema 5 = 21) = **32 통과**.

- [ ] **Step 2: 타입·린트·빌드**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: 모두 PASS.

- [ ] **Step 3: 런타임 브라우저 스모크 (happy path)**

`.env.local`에 `SESSION_SECRET`·`MOCK_IDP_SECRET`·`SUPABASE_SERVICE_ROLE_KEY` 설정 확인 후 `pnpm dev` (또는 `pnpm build && pnpm start`). 브라우저(claude-in-chrome 또는 수동):
1. `/signup` 접속 → 1단계 폼 표시.
2. 이름=`테스트가입`, 휴대폰=`01098765432`, 회사=`테스트㈜` 입력 → "휴대폰 인증번호 받기" 클릭.
3. `/signup?step=verify` 로 이동, **개발용 인증번호** 표시 확인.
4. 표시된 인증번호 입력 + 실명확인 체크박스 **2개 이상** 선택 → "가입 완료".
5. `/`(대시보드)로 리다이렉트 + 우상단 `테스트가입님` 표시(자동 로그인) 확인.
Expected: 위 플로 정상 동작.

- [ ] **Step 4: 런타임 스모크 (차단 케이스)**

1. **4중 1**: 새 `/signup` → 1단계 통과 → 2단계에서 체크박스 1개만 → "가입 완료" → `error=verify` 메시지("최소 2가지") 표시, 가입 안 됨.
2. **인증번호 오류**: 2단계에서 틀린 코드 → `error=code` 메시지.
3. **중복가입(DI)**: Step 3에서 가입한 동일 이름·휴대폰으로 다시 전체 플로 → 마지막에 `error=dup`("이미 가입된 사용자") 표시.
Expected: 각 차단 동작 + 한국어 메시지.

- [ ] **Step 5: 정리 + 검증 결과 기록**

런타임 스모크로 생성된 테스트 가입자 행은 학습용이므로 남겨도 무방(또는 `mcp__supabase__execute_sql`로 `delete from subscribers where name='테스트가입'`). 검증 결과(통과/실패)를 다음 태스크 학습 문서에 반영.

> 이 태스크는 검증 전용이므로 별도 커밋 없음. 코드 수정이 발생하면 해당 Task 의 커밋 컨벤션으로 커밋.

---

## Task 10: 학습 문서 09 + 목차 + ROADMAP 갱신

**Files:**
- Create: `docs/learning/09-mock-fintech-signup.html`
- Modify: `docs/learning/index.html`
- Modify: `docs/ROADMAP.md`

**Interfaces:** 문서/체크리스트만. 코드 의존 없음.

- [ ] **Step 1: 학습 문서 09 작성**

Create `docs/learning/09-mock-fintech-signup.html` — 기존 `08-mock-fintech-auth.html`과 동일한 톤/스타일(넘버링·시각화 HTML). 포함 내용:
- **개념 ↔ 구현 대조**: 휴대폰 본인확인 → `identity.issuePhoneCode/verifyPhoneCode`; CI/DI(연계정보/중복가입확인) → `ci.generateCi/generateDi`; 비대면 실명확인 4중 2 → `verification.isIdentityVerified`.
- **CI vs DI 다이어그램**: 동일인 → 같은 CI(서비스 무관) / 서비스마다 다른 DI(상호 추적 방지). 단방향 해시.
- **가입 플로 시퀀스**: 기본정보 → SMS(mock) → 인증번호 → CI/DI 발급 → DI 중복확인 → INSERT(service_role) → 자동 세션.
- **보안 메모**: 조작된 `signup_tx` 쿠키 방어(JSON.parse guard), `redirect()`를 try/catch 밖에 두는 이유, 가입 INSERT는 `service_role`(RLS 우회, 서버 전용)로 처리하는 이유.
- **한계/후속(슬라이스 3)**: RBAC, "본인 계좌만 조회"(서버측 `subscriber_id` 필터 + per-subscriber 캐시), 세션 갱신, 실제 SMS/생체.
- 문서 하단에 `07`(배경)·`08`(로그인)과의 연결 링크.

- [ ] **Step 2: 목차에 09 추가**

Modify `docs/learning/index.html` — `08` 항목 뒤에 `09-mock-fintech-signup.html`(제목: "Mock 금융권 가입·본인확인·실명확인") 링크를 동일 마크업으로 추가.

- [ ] **Step 3: ROADMAP — Phase 4 슬라이스 2 체크 + 슬라이스 3 경계 정정**

Modify `docs/ROADMAP.md` Phase 4 섹션:
- `RBAC: 가입자 / 관리자 권한 분리` 줄의 표기를 `**슬라이스 3/후속**`으로 정정(현재 "슬라이스 2/후속").
- `RLS 정책으로 "본인 계좌만 조회" 보장` 줄의 표기를 `**슬라이스 3**`으로 정정(현재 "슬라이스 2"). per-subscriber 캐시 재설계 동반임을 한 줄 주석.
- 슬라이스 2(가입·본인확인·CI/DI·실명확인) 완료 요약 블록 추가(슬라이스 1 블록과 동일 형식): 구현 파일, 32 테스트, 자동 로그인, service_role INSERT, 학습문서 09.
- "진행 현황" → 완료에 "Phase 4 슬라이스 2" 추가, "현재 위치"를 ② Phase 3(Server Actions·폼) / 슬라이스 3(RBAC·본인계좌 RLS) / Phase 5 로 갱신.

- [ ] **Step 4: 검증**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS (문서 변경이라 코드 영향 없음; 회귀 확인용).

- [ ] **Step 5: Commit**

```bash
git add docs/learning/09-mock-fintech-signup.html docs/learning/index.html docs/ROADMAP.md
git commit -m "$(cat <<'EOF'
docs: add learning doc 09 and update roadmap for auth slice 2

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Self-Review (작성자 체크 완료)

- **Spec coverage**: §7-A 플로 1~5 전부 매핑 — 기본정보(Task 8) · 휴대폰 본인확인(Task 4) · CI/DI 발급(Task 2/4) · 4중 2(Task 3) · CI 연결/가입완료(Task 6/7). §10 단위테스트 4종(JWT 제외=슬라이스1, CI/DI·4중2·OIDC state) 중 CI/DI(Task 2)·4중2(Task 3) 신규 커버, identity·schema 추가 커버. §6 DB 모델(`subscribers` CI + DI 추가) Task 1. §8 의존성(jose 재사용·zod·env) 준수. §11 학습문서 09 Task 10. §9 에러처리(한국어·redirect 분기) Task 7/8.
- **Placeholder scan**: 모든 코드 스텝에 실제 코드 포함. "적절한 에러처리" 류 없음 — redirect 분기·JSON.parse guard 명시.
- **Type consistency**: `VerificationChannel`(Task 3) ↔ actions 필터(Task 7) 일치. `issueIdentityCredentials` 반환 `{ci,di}`(Task 4) ↔ `insertSubscriber` 인자(Task 6/7) 일치. `SIGNUP_TX_COOKIE`(Task 4) ↔ actions/SignupFlow(Task 7/8) 일치. `getPendingPhoneCode`(Task 4) ↔ SignupFlow(Task 8) 일치.
- **결정 근거**: 가입 INSERT=`service_role`(CLAUDE.md 관리자 작업 규칙, 키 이미 `.env.local`에 존재). 임시 RLS INSERT 정책 미사용. RBAC·본인계좌 RLS=슬라이스 3(spec §2 제외 + per-subscriber 캐시 재작업).
