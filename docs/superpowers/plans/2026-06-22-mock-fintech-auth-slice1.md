# Mock 금융권 인증 슬라이스 1 (공통 기반 + OIDC 로그인) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 자체 Mock IdP(간편인증 제공자)와 RP(우리 대시보드)를 양쪽 다 구현하여, OAuth2/OIDC 위임 로그인 플로(authorize→approve→code→token→userinfo→세션)를 로컬·가상으로 완성하고, 로그인 결과가 화면에 관찰되게 한다.

**Architecture:** Feature-First(`src/features/auth`, `src/features/mock-idp`). 순수 로직(JWT 서명/검증·OIDC 파라미터·코드 스토어)은 `server-only` 없는 파일로 분리해 Vitest로 TDD하고, 쿠키·fetch·env에 의존하는 조합 계층은 `server-only` 파일에 둔다. 세션은 `jose` HS256 JWT(httpOnly 쿠키). 보호는 `proxy.ts`(JWT 검증) + 서버 계층(레이아웃/액션 재검증) 이중.

**Tech Stack:** Next.js 16.2.9 (App Router, cacheComponents 활성), React 19.2.4, TypeScript strict, `jose`, `zod`, Vitest, Supabase(PostgreSQL).

## Global Constraints

- **소스 루트 `src/`**, `@/*` → `src/*`. 도메인 코드는 `src/features/<domain>/`, 외부는 공개 배럴(`@/features/auth`, `@/features/mock-idp`)로만 import. `app/`·`proxy.ts`는 조립/라우팅만. (`docs/ARCHITECTURE.md`)
- **들여쓰기 2칸, 한글 주석, `any` 금지, 함수 반환 타입 명시, `null` 대신 `undefined`.** (`code-style.md`)
- **`cacheComponents: true` 가 전역 활성**이다. 새 페이지/레이아웃에서 `searchParams`·`cookies()` 등 런타임 데이터를 읽으면 반드시 `<Suspense>` 안쪽 async 자식으로 분리한다(Promise를 await 없이 자식에 전달). 안 그러면 `pnpm build` 프리렌더에서 에러.
- **검증 게이트(매 태스크 종료)**: `pnpm test`(해당 테스트) + `pnpm typecheck && pnpm lint`. 라우트·proxy가 얽힌 태스크는 **추가로 `pnpm build`**.
- **`server-only` 모듈**(`session.ts`·`oidc-client.ts`·`idp.ts`)은 상단에 `import "server-only";`. 순수 로직 파일에는 넣지 않는다.
- **시크릿은 커밋 금지.** `.env.local.example`에는 키만. 실제 값은 `.env.local`.
- **에러 메시지·UI 문구는 한국어.** 통일 응답: 성공 `{ data, message? }` / 에러 `{ error, code? }`.
- **공유 상수(verbatim)**:
  - `SESSION_COOKIE = "rp_session"`, `OIDC_TX_COOKIE = "oidc_tx"`
  - OIDC: `clientId = "retirement-dashboard"`, `redirectUri = "http://localhost:3000/auth/callback"`, `provider = "pass"`, `scope = "openid"`
  - `MOCK_CI = "MOCK-CI-KIMTOIJIK-0001"` (이 값을 `subscribers.ci` 시드와 mock-idp 유저에 **동일하게** 사용)
  - 시드 가입자: `id = "6945272d-c002-482f-a6d6-b45aa8b9854a"`, `name = "김퇴직"`
  - 앱 베이스 URL: `process.env.APP_BASE_URL ?? "http://localhost:3000"`

---

## 파일 구조 (이 슬라이스에서 생성/수정)

**생성**
- `vitest.config.ts`, `test/stubs/server-only.ts` — 테스트 인프라
- `src/features/auth/constants.ts` — 쿠키명·OIDC 설정·MOCK_CI (순수)
- `src/features/auth/types.ts` — `SessionClaims` 등 (순수)
- `src/features/auth/jwt.ts` — JWT 서명/검증 (순수, TDD)
- `src/features/auth/oidc.ts` — authorize URL·state·nonce (순수, TDD)
- `src/features/auth/session.ts` — 쿠키 세션 헬퍼 (server-only)
- `src/features/auth/oidc-client.ts` — RP측 OIDC 조합 (server-only)
- `src/features/auth/queries.ts` — `getSubscriberByCi` (server-only)
- `src/features/auth/schema.ts` — Zod 입력 스키마
- `src/features/auth/actions.ts` — login/logout Server Actions
- `src/features/auth/components/LoginButtons.tsx`, `SessionBadge.tsx`
- `src/features/auth/index.ts` — 공개 배럴
- `src/features/mock-idp/store.ts` — in-memory 코드/토큰/유저 스토어 (순수, TDD)
- `src/features/mock-idp/idp.ts` — 토큰 교환·userinfo·id_token (server-only)
- `src/features/mock-idp/index.ts` — 공개 배럴
- `src/app/(auth)/login/page.tsx`
- `src/app/idp/authorize/page.tsx`
- `src/app/idp/approve/route.ts`, `src/app/idp/token/route.ts`, `src/app/idp/userinfo/route.ts`
- `src/app/auth/callback/route.ts`
- `src/proxy.ts`

**수정**
- `package.json` (deps/scripts), `.env.local.example`
- `src/types/supabase.ts` (재생성: `ci` 컬럼)
- `src/app/(dashboard)/layout.tsx` (세션 신원 표시 + 로그아웃)
- `docs/ROADMAP.md`, `docs/learning/index.html` (+ 학습 문서 08)

---

## Task 1: 테스트 인프라 · 의존성 · 환경변수

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `test/stubs/server-only.ts`
- Modify: `.env.local.example`

**Interfaces:**
- Produces: `pnpm test` 명령, `@/*`·`server-only` Vitest alias, `jose`·`zod`·`vitest` 설치.

- [ ] **Step 1: 의존성 설치**

```bash
pnpm add jose zod
pnpm add -D vitest
```

- [ ] **Step 2: `package.json` scripts 에 test 추가**

`scripts` 블록을 다음으로 수정(기존 항목 유지):

```json
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  },
```

- [ ] **Step 3: server-only 스텁 생성**

`test/stubs/server-only.ts`:

```ts
// Vitest(node 환경)에서 `import "server-only"` 가 throw 하지 않도록 빈 모듈로 대체한다.
export {};
```

- [ ] **Step 4: vitest.config.ts 생성**

```ts
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// tsconfig 의 paths 는 Vitest 로 전달되지 않으므로 alias 를 직접 지정한다.
// server-only 는 node 테스트에서 throw 하므로 빈 스텁으로 매핑한다.
export default defineConfig({
  test: { environment: "node", globals: true },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./test/stubs/server-only.ts", import.meta.url),
      ),
    },
  },
});
```

- [ ] **Step 5: 스모크 테스트로 인프라 확인**

`test/smoke.test.ts`:

```ts
import { describe, expect, it } from "vitest";

describe("test infra", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
```

Run: `pnpm test`
Expected: PASS (1 passed)

- [ ] **Step 6: 스모크 테스트 삭제**

```bash
rm test/smoke.test.ts
```

- [ ] **Step 7: `.env.local.example` 에 인증 시크릿 키 추가**

파일 끝에 추가:

```bash

# Mock 금융권 인증 (슬라이스 1) — 로컬 전용 시크릿. 실제 값은 .env.local 에.
# 생성 예: openssl rand -base64 32
SESSION_SECRET=
MOCK_IDP_SECRET=
# 서버-서버 fetch 베이스 URL (미설정 시 http://localhost:3000)
APP_BASE_URL=http://localhost:3000
```

- [ ] **Step 8: 사용자 안내 — `.env.local` 에 실제 값 입력**

> ⚠️ 실행 전 사용자가 `.env.local` 에 다음을 추가해야 한다(커밋 금지):
> ```bash
> SESSION_SECRET=$(openssl rand -base64 32)
> MOCK_IDP_SECRET=$(openssl rand -base64 32)
> ```
> 각 명령 결과를 `.env.local` 에 붙여넣는다.

- [ ] **Step 9: 검증 후 커밋**

Run: `pnpm typecheck && pnpm lint`
Expected: 통과

```bash
git add package.json pnpm-lock.yaml vitest.config.ts test/stubs/server-only.ts .env.local.example
git commit -m "chore: add vitest, jose, zod and auth env scaffolding"
```

---

## Task 2: DB — `ci` 컬럼 마이그레이션 · 시드 · 타입 재생성

**Files:**
- Modify: `src/types/supabase.ts` (재생성)

**Interfaces:**
- Produces: `subscribers.ci`(text, unique, nullable) 컬럼 + 김퇴직 행에 `MOCK-CI-KIMTOIJIK-0001` 시드. 타입 `Database["public"]["Tables"]["subscribers"]["Row"].ci: string | null`.

- [ ] **Step 1: 마이그레이션 적용 (Supabase MCP `apply_migration`)**

name: `add_ci_to_subscribers`, query:

```sql
alter table public.subscribers add column if not exists ci text;
create unique index if not exists subscribers_ci_key on public.subscribers (ci);
comment on column public.subscribers.ci is 'Mock 연계정보(CI). 실제론 88-byte base64. 학습용 가상 값.';
```

- [ ] **Step 2: 시드 — 김퇴직에 mock CI 연결 (Supabase MCP `execute_sql`)**

```sql
update public.subscribers
set ci = 'MOCK-CI-KIMTOIJIK-0001'
where id = '6945272d-c002-482f-a6d6-b45aa8b9854a';
```

- [ ] **Step 3: 시드 검증**

```sql
select id, name, ci from public.subscribers;
```
Expected: 김퇴직 행의 `ci = 'MOCK-CI-KIMTOIJIK-0001'`.

- [ ] **Step 4: 타입 재생성 (Supabase MCP `generate_typescript_types`) → `src/types/supabase.ts` 덮어쓰기**

생성 결과로 파일 전체를 교체한다. `subscribers` Row 에 `ci: string | null` 이 포함되어야 한다.

- [ ] **Step 5: 검증 후 커밋**

Run: `pnpm typecheck`
Expected: 통과 (기존 `queries.ts` 의 `select("id, name, employer")` 는 영향 없음)

```bash
git add src/types/supabase.ts
git commit -m "feat: add ci column to subscribers and regenerate types"
```

---

## Task 3: 공유 상수 · 타입 · 순수 JWT 로직 (TDD)

**Files:**
- Create: `src/features/auth/constants.ts`
- Create: `src/features/auth/types.ts`
- Create: `src/features/auth/jwt.ts`
- Test: `src/features/auth/jwt.test.ts`

**Interfaces:**
- Produces:
  - `constants.ts`: `SESSION_COOKIE`, `OIDC_TX_COOKIE`, `MOCK_CI`, `OIDC_CONFIG = { clientId, redirectUri, provider, scope, baseUrl }`
  - `types.ts`: `type SessionClaims = { sub: string; ci: string; name: string }`
  - `jwt.ts`: `signSessionToken(claims: SessionClaims, secret: Uint8Array, expiresIn?: string): Promise<string>`, `verifySessionToken(token: string, secret: Uint8Array): Promise<SessionClaims | undefined>`

- [ ] **Step 1: constants.ts 작성**

```ts
// 인증 공유 상수 (순수 — server-only 아님). proxy·테스트에서도 import 한다.
export const SESSION_COOKIE = "rp_session";
export const OIDC_TX_COOKIE = "oidc_tx";

// 시드 가입자에 연결된 가상 CI. mock-idp 유저와 subscribers.ci 양쪽에 동일하게 쓴다.
export const MOCK_CI = "MOCK-CI-KIMTOIJIK-0001";

// RP(우리 서비스)의 OIDC 클라이언트 설정 (전부 로컬·가상).
export const OIDC_CONFIG = {
  clientId: "retirement-dashboard",
  redirectUri: "http://localhost:3000/auth/callback",
  provider: "pass",
  scope: "openid",
  baseUrl: process.env.APP_BASE_URL ?? "http://localhost:3000",
} as const;
```

- [ ] **Step 2: types.ts 작성**

```ts
// RP 세션 JWT 클레임.
export type SessionClaims = {
  /** subscribers.id */
  sub: string;
  /** 연계정보(CI) */
  ci: string;
  /** 표시용 이름 */
  name: string;
};
```

- [ ] **Step 3: 실패하는 테스트 작성**

`src/features/auth/jwt.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { signSessionToken, verifySessionToken } from "./jwt";

const secret = new TextEncoder().encode("test-secret-0123456789-abcdef-xyz");
const other = new TextEncoder().encode("other-secret-0123456789-abcdef-xy");
const claims = { sub: "sub-1", ci: "CI-1", name: "김퇴직" };

describe("signSessionToken / verifySessionToken", () => {
  it("서명한 토큰을 같은 시크릿으로 검증하면 클레임이 왕복된다", async () => {
    const token = await signSessionToken(claims, secret);
    expect(await verifySessionToken(token, secret)).toEqual(claims);
  });

  it("다른 시크릿으로 검증하면 undefined", async () => {
    const token = await signSessionToken(claims, secret);
    expect(await verifySessionToken(token, other)).toBeUndefined();
  });

  it("변조된 토큰은 undefined", async () => {
    const token = await signSessionToken(claims, secret);
    expect(await verifySessionToken(`${token}x`, secret)).toBeUndefined();
  });

  it("만료된 토큰은 undefined", async () => {
    const token = await signSessionToken(claims, secret, "0s");
    await new Promise((r) => setTimeout(r, 1100));
    expect(await verifySessionToken(token, secret)).toBeUndefined();
  });
});
```

- [ ] **Step 4: 테스트 실패 확인**

Run: `pnpm test src/features/auth/jwt.test.ts`
Expected: FAIL ("Cannot find module './jwt'" 또는 미정의)

- [ ] **Step 5: jwt.ts 구현**

```ts
import { SignJWT, jwtVerify } from "jose";

import type { SessionClaims } from "./types";

// 순수 JWT 서명/검증 (HS256). server-only 아님 → Vitest 로 단위 테스트 가능.
// 시크릿은 호출자가 Uint8Array 로 주입한다(여기서 env 를 읽지 않는다).
export async function signSessionToken(
  claims: SessionClaims,
  secret: Uint8Array,
  expiresIn: string = "1h",
): Promise<string> {
  return new SignJWT({ sub: claims.sub, ci: claims.ci, name: claims.name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secret);
}

export async function verifySessionToken(
  token: string,
  secret: Uint8Array,
): Promise<SessionClaims | undefined> {
  try {
    const { payload } = await jwtVerify(token, secret);
    if (
      typeof payload.sub === "string" &&
      typeof payload.ci === "string" &&
      typeof payload.name === "string"
    ) {
      return { sub: payload.sub, ci: payload.ci, name: payload.name };
    }
    return undefined;
  } catch {
    // 서명 불일치·만료·형식 오류 → 무효 세션
    return undefined;
  }
}
```

- [ ] **Step 6: 테스트 통과 확인**

Run: `pnpm test src/features/auth/jwt.test.ts`
Expected: PASS (4 passed)

- [ ] **Step 7: 검증 후 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add src/features/auth/constants.ts src/features/auth/types.ts src/features/auth/jwt.ts src/features/auth/jwt.test.ts
git commit -m "feat: add session JWT sign/verify with tests"
```

---

## Task 4: 순수 OIDC 파라미터 로직 (TDD)

**Files:**
- Create: `src/features/auth/oidc.ts`
- Test: `src/features/auth/oidc.test.ts`

**Interfaces:**
- Consumes: 없음(순수).
- Produces:
  - `generateState(): string`, `generateNonce(): string`
  - `buildAuthorizeUrl(params: { clientId: string; redirectUri: string; state: string; nonce: string; provider: string; scope?: string }): string` — `/idp/authorize?...` 상대 경로 반환

- [ ] **Step 1: 실패하는 테스트 작성**

`src/features/auth/oidc.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { buildAuthorizeUrl, generateNonce, generateState } from "./oidc";

describe("buildAuthorizeUrl", () => {
  it("authorize 경로에 OIDC 파라미터를 담는다", () => {
    const url = buildAuthorizeUrl({
      clientId: "retirement-dashboard",
      redirectUri: "http://localhost:3000/auth/callback",
      state: "st-1",
      nonce: "no-1",
      provider: "pass",
    });
    const parsed = new URL(url, "http://localhost:3000");
    expect(parsed.pathname).toBe("/idp/authorize");
    expect(parsed.searchParams.get("response_type")).toBe("code");
    expect(parsed.searchParams.get("client_id")).toBe("retirement-dashboard");
    expect(parsed.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/auth/callback",
    );
    expect(parsed.searchParams.get("state")).toBe("st-1");
    expect(parsed.searchParams.get("nonce")).toBe("no-1");
    expect(parsed.searchParams.get("provider")).toBe("pass");
    expect(parsed.searchParams.get("scope")).toBe("openid");
  });
});

describe("generateState / generateNonce", () => {
  it("호출마다 서로 다른 값을 만든다", () => {
    expect(generateState()).not.toBe(generateState());
    expect(generateNonce()).not.toBe(generateNonce());
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm test src/features/auth/oidc.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: oidc.ts 구현**

```ts
// 순수 OIDC 파라미터 로직 (server-only 아님). RP 가 authorize 리다이렉트를 만들 때 사용.
export function generateState(): string {
  return crypto.randomUUID();
}

export function generateNonce(): string {
  return crypto.randomUUID();
}

type AuthorizeParams = {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  provider: string;
  scope?: string;
};

export function buildAuthorizeUrl(params: AuthorizeParams): string {
  const search = new URLSearchParams({
    response_type: "code",
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    scope: params.scope ?? "openid",
    state: params.state,
    nonce: params.nonce,
    provider: params.provider,
  });
  return `/idp/authorize?${search.toString()}`;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `pnpm test src/features/auth/oidc.test.ts`
Expected: PASS (2 passed)

- [ ] **Step 5: 검증 후 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add src/features/auth/oidc.ts src/features/auth/oidc.test.ts
git commit -m "feat: add pure OIDC authorize-url/state/nonce helpers with tests"
```

---

## Task 5: Mock IdP 스토어 — 인가코드 단일사용 (TDD)

**Files:**
- Create: `src/features/mock-idp/store.ts`
- Test: `src/features/mock-idp/store.test.ts`

**Interfaces:**
- Consumes: `MOCK_CI` from `@/features/auth` (배럴은 Task 9에서 생성되므로 여기서는 `constants` 직접 import 회피 위해 값 주입). → 스토어는 `MOCK_CI` 를 `@/features/auth/constants` 에서 import 한다(공개 배럴 아님이지만 동일 슬라이스 내 상수 공유; 깔끔히 하려면 Task 9에서 배럴 경유로 교체).
- Produces:
  - `type CodeRecord = { ci: string; nonce: string; clientId: string; redirectUri: string; expiresAt: number; used: boolean }`
  - `issueCode(input: { ci: string; nonce: string; clientId: string; redirectUri: string }, now?: number): string`
  - `consumeCode(code: string, now?: number): CodeRecord | undefined` (단일사용·만료 검사)
  - `putAccessToken(ci: string): string`, `getCiByAccessToken(token: string): string | undefined`
  - `MOCK_IDP_USER = { id: "idp-user-001", ci: MOCK_CI, name: "김퇴직" }`

- [ ] **Step 1: 실패하는 테스트 작성**

`src/features/mock-idp/store.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import {
  consumeCode,
  getCiByAccessToken,
  issueCode,
  putAccessToken,
} from "./store";

const base = {
  ci: "CI-1",
  nonce: "no-1",
  clientId: "retirement-dashboard",
  redirectUri: "http://localhost:3000/auth/callback",
};

describe("issueCode / consumeCode", () => {
  it("발급한 코드를 한 번 소비하면 레코드를 돌려준다", () => {
    const code = issueCode(base);
    const rec = consumeCode(code);
    expect(rec?.ci).toBe("CI-1");
    expect(rec?.nonce).toBe("no-1");
  });

  it("같은 코드를 두 번 소비하면 두 번째는 undefined (단일사용)", () => {
    const code = issueCode(base);
    consumeCode(code);
    expect(consumeCode(code)).toBeUndefined();
  });

  it("존재하지 않는 코드는 undefined", () => {
    expect(consumeCode("nope")).toBeUndefined();
  });

  it("만료된 코드는 undefined", () => {
    const code = issueCode(base, 1_000);
    // 발급 시점 1_000ms, 5분 후 이후 시각으로 소비
    expect(consumeCode(code, 1_000 + 5 * 60_000 + 1)).toBeUndefined();
  });
});

describe("access token 스토어", () => {
  it("발급한 access token 으로 ci 를 되찾는다", () => {
    const token = putAccessToken("CI-9");
    expect(getCiByAccessToken(token)).toBe("CI-9");
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm test src/features/mock-idp/store.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: store.ts 구현**

```ts
import { MOCK_CI } from "@/features/auth/constants";

// Mock IdP 내부 가상 스토어 (in-memory). "외부기관 내부 데이터라 가상" 원칙.
// 프로세스 재시작 시 리셋된다. proxy 에서는 절대 import 하지 않는다(공유 전역 의존 금지).

export type CodeRecord = {
  ci: string;
  nonce: string;
  clientId: string;
  redirectUri: string;
  expiresAt: number;
  used: boolean;
};

const CODE_TTL_MS = 5 * 60_000;

const codes = new Map<string, CodeRecord>();
const accessTokens = new Map<string, string>(); // access_token → ci

// 인가코드 발급. now 는 테스트 주입용(기본 현재시각).
export function issueCode(
  input: { ci: string; nonce: string; clientId: string; redirectUri: string },
  now: number = Date.now(),
): string {
  const code = crypto.randomUUID();
  codes.set(code, { ...input, expiresAt: now + CODE_TTL_MS, used: false });
  return code;
}

// 인가코드 소비(단일사용 + 만료 검사). 성공 시 레코드, 실패 시 undefined.
export function consumeCode(
  code: string,
  now: number = Date.now(),
): CodeRecord | undefined {
  const rec = codes.get(code);
  if (!rec) return undefined;
  if (rec.used) return undefined;
  if (now > rec.expiresAt) return undefined;
  rec.used = true;
  return rec;
}

export function putAccessToken(ci: string): string {
  const token = crypto.randomUUID();
  accessTokens.set(token, ci);
  return token;
}

export function getCiByAccessToken(token: string): string | undefined {
  return accessTokens.get(token);
}

// Mock 간편인증 제공자가 인증해 주는 단일 가상 사용자.
export const MOCK_IDP_USER = {
  id: "idp-user-001",
  ci: MOCK_CI,
  name: "김퇴직",
} as const;
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `pnpm test src/features/mock-idp/store.test.ts`
Expected: PASS (5 passed)

- [ ] **Step 5: 검증 후 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add src/features/mock-idp/store.ts src/features/mock-idp/store.test.ts
git commit -m "feat: add mock IdP in-memory store with single-use codes and tests"
```

---

## Task 6: Mock IdP 조합 계층 — 토큰 교환 · userinfo (server-only)

**Files:**
- Create: `src/features/mock-idp/idp.ts`
- Create: `src/features/mock-idp/index.ts`

**Interfaces:**
- Consumes: `consumeCode`, `putAccessToken`, `getCiByAccessToken`, `MOCK_IDP_USER` from `./store`.
- Produces (배럴 `@/features/mock-idp`):
  - `exchangeCodeForTokens(code: string): Promise<{ access_token: string; id_token: string; token_type: "Bearer" } | undefined>`
  - `getUserinfo(accessToken: string): { ci: string } | undefined`
  - `MOCK_IDP_USER`, `issueCode` (approve 라우트가 사용)

- [ ] **Step 1: idp.ts 구현**

```ts
import "server-only";

import { SignJWT } from "jose";

import { consumeCode, getCiByAccessToken, putAccessToken } from "./store";

// Mock IdP 의 token/userinfo 처리. id_token 은 MOCK_IDP_SECRET 으로 서명한다.
function idpSecret(): Uint8Array {
  return new TextEncoder().encode(process.env.MOCK_IDP_SECRET!);
}

// 인가코드 → 토큰 교환. 코드가 유효(미사용·미만료)하면 access/id 토큰 발급.
export async function exchangeCodeForTokens(
  code: string,
): Promise<
  { access_token: string; id_token: string; token_type: "Bearer" } | undefined
> {
  const rec = consumeCode(code);
  if (!rec) return undefined;

  const idToken = await new SignJWT({ ci: rec.ci, nonce: rec.nonce })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("idp-user-001")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(idpSecret());

  const accessToken = putAccessToken(rec.ci);
  return { access_token: accessToken, id_token: idToken, token_type: "Bearer" };
}

// access token 으로 신원(CI) 반환.
export function getUserinfo(accessToken: string): { ci: string } | undefined {
  const ci = getCiByAccessToken(accessToken);
  if (!ci) return undefined;
  return { ci };
}
```

- [ ] **Step 2: 배럴 index.ts 작성**

```ts
// mock-idp 공개 API. 외부(app 라우트)는 이 배럴로만 import.
export { exchangeCodeForTokens, getUserinfo } from "./idp";
export { issueCode, MOCK_IDP_USER } from "./store";
```

- [ ] **Step 3: 검증 후 커밋**

Run: `pnpm typecheck && pnpm lint`
Expected: 통과 (이 태스크는 라우트 미연결이라 단위 테스트 없음 — 플로는 Task 12에서 검증)

```bash
git add src/features/mock-idp/idp.ts src/features/mock-idp/index.ts
git commit -m "feat: add mock IdP token exchange and userinfo (server-only)"
```

---

## Task 7: Mock IdP 라우트 — authorize 화면 · approve · token · userinfo

**Files:**
- Create: `src/app/idp/authorize/page.tsx`
- Create: `src/app/idp/approve/route.ts`
- Create: `src/app/idp/token/route.ts`
- Create: `src/app/idp/userinfo/route.ts`

**Interfaces:**
- Consumes: `issueCode`, `MOCK_IDP_USER`, `exchangeCodeForTokens`, `getUserinfo` from `@/features/mock-idp`.
- Produces: 브라우저 리다이렉트 경계 `/idp/authorize`(GET 화면) → `/idp/approve`(POST) → RP `redirect_uri`. 서버-서버 `/idp/token`(POST), `/idp/userinfo`(GET).

- [ ] **Step 1: authorize 화면 (searchParams → Suspense 패턴)**

`src/app/idp/authorize/page.tsx`:

```tsx
import { Suspense } from "react";

// Mock 간편인증 IdP 승인 화면. cacheComponents 전역 활성이므로
// searchParams 접근부는 <Suspense> 안쪽 async 자식으로 분리한다.
export default function IdpAuthorizePage(props: PageProps<"/idp/authorize">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6">
      <h1 className="text-xl font-semibold">PASS 간편인증 (가상)</h1>
      <Suspense fallback={<p className="text-sm text-black/60">불러오는 중…</p>}>
        <ApproveForm searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

type ApproveFormProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

async function ApproveForm({ searchParams }: ApproveFormProps): Promise<React.ReactElement> {
  const sp = await searchParams;
  const get = (k: string): string =>
    typeof sp[k] === "string" ? (sp[k] as string) : "";

  return (
    <form action="/idp/approve" method="post" className="flex flex-col gap-4">
      {/* RP 가 보낸 OIDC 파라미터를 그대로 approve 로 전달 */}
      {["client_id", "redirect_uri", "state", "nonce", "provider"].map((k) => (
        <input key={k} type="hidden" name={k} value={get(k)} />
      ))}
      <p className="text-sm text-black/70 dark:text-white/70">
        앱 푸시 알림을 확인하고 생체/PIN 으로 본인 인증을 시뮬레이션합니다.
      </p>
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        인증하고 동의
      </button>
    </form>
  );
}
```

- [ ] **Step 2: approve 라우트 — 인가코드 발급 후 RP 콜백으로 리다이렉트**

`src/app/idp/approve/route.ts`:

```ts
import { issueCode, MOCK_IDP_USER } from "@/features/mock-idp";

import type { NextRequest } from "next/server";

// 사용자가 IdP 승인 → 인가코드 발급 → RP redirect_uri 로 302.
export async function POST(request: NextRequest): Promise<Response> {
  const form = await request.formData();
  const clientId = String(form.get("client_id") ?? "");
  const redirectUri = String(form.get("redirect_uri") ?? "");
  const state = String(form.get("state") ?? "");
  const nonce = String(form.get("nonce") ?? "");

  if (!clientId || !redirectUri || !state || !nonce) {
    return Response.json(
      { error: "필수 인증 파라미터가 누락되었습니다." },
      { status: 400 },
    );
  }

  // 가상 단일 사용자의 CI 로 코드 발급
  const code = issueCode({
    ci: MOCK_IDP_USER.ci,
    nonce,
    clientId,
    redirectUri,
  });

  const callback = new URL(redirectUri);
  callback.searchParams.set("code", code);
  callback.searchParams.set("state", state);
  return Response.redirect(callback, 303);
}
```

- [ ] **Step 3: token 라우트 — code → 토큰**

`src/app/idp/token/route.ts`:

```ts
import { exchangeCodeForTokens } from "@/features/mock-idp";

import type { NextRequest } from "next/server";

// 서버-서버 토큰 교환 엔드포인트.
export async function POST(request: NextRequest): Promise<Response> {
  const form = await request.formData();
  const code = String(form.get("code") ?? "");
  if (!code) {
    return Response.json({ error: "code 가 필요합니다." }, { status: 400 });
  }

  const tokens = await exchangeCodeForTokens(code);
  if (!tokens) {
    return Response.json(
      { error: "유효하지 않거나 만료된 인가코드입니다." },
      { status: 400 },
    );
  }
  return Response.json(tokens);
}
```

- [ ] **Step 4: userinfo 라우트 — Bearer → CI**

`src/app/idp/userinfo/route.ts`:

```ts
import { getUserinfo } from "@/features/mock-idp";

import type { NextRequest } from "next/server";

// access token(Bearer)으로 신원(CI) 반환.
export async function GET(request: NextRequest): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const info = token ? getUserinfo(token) : undefined;
  if (!info) {
    return Response.json({ error: "유효하지 않은 토큰입니다." }, { status: 401 });
  }
  return Response.json({ data: info });
}
```

- [ ] **Step 5: 빌드 게이트 (라우트 얽힘 → build 필수)**

Run: `pnpm build`
Expected: 성공. `/idp/authorize` 가 ◐(PPR) 또는 ƒ, `/idp/approve`·`/idp/token`·`/idp/userinfo` 가 ƒ(Dynamic) 로 표시.

- [ ] **Step 6: 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add "src/app/idp"
git commit -m "feat: add mock IdP routes (authorize/approve/token/userinfo)"
```

---

## Task 8: RP 세션 헬퍼 · OIDC 클라이언트 조합 (server-only)

**Files:**
- Create: `src/features/auth/session.ts`
- Create: `src/features/auth/oidc-client.ts`

**Interfaces:**
- Consumes: `signSessionToken`/`verifySessionToken` from `./jwt`, `SESSION_COOKIE`/`OIDC_TX_COOKIE`/`OIDC_CONFIG` from `./constants`, `buildAuthorizeUrl`/`generateState`/`generateNonce` from `./oidc`.
- Produces:
  - `session.ts`: `createSession(claims: SessionClaims): Promise<void>`, `getSession(): Promise<SessionClaims | undefined>`, `clearSession(): Promise<void>`
  - `oidc-client.ts`: `startLogin(provider: string): Promise<string>` (반환: authorize 경로), `completeLogin(code: string, state: string): Promise<{ ci: string } | undefined>`

- [ ] **Step 1: session.ts 작성**

```ts
import "server-only";

import { cookies } from "next/headers";

import { SESSION_COOKIE } from "./constants";
import { signSessionToken, verifySessionToken } from "./jwt";

import type { SessionClaims } from "./types";

function sessionSecret(): Uint8Array {
  return new TextEncoder().encode(process.env.SESSION_SECRET!);
}

// 세션 JWT 발급 + httpOnly 쿠키 설정. Route Handler / Server Action 에서만 호출.
export async function createSession(claims: SessionClaims): Promise<void> {
  const token = await signSessionToken(claims, sessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60, // 1시간
  });
}

// 현재 세션 클레임 읽기(쿠키 + 검증). 미인증/무효면 undefined.
export async function getSession(): Promise<SessionClaims | undefined> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return undefined;
  return verifySessionToken(token, sessionSecret());
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
```

- [ ] **Step 2: oidc-client.ts 작성**

```ts
import "server-only";

import { jwtVerify } from "jose";
import { cookies } from "next/headers";

import { OIDC_CONFIG, OIDC_TX_COOKIE } from "./constants";
import { buildAuthorizeUrl, generateNonce, generateState } from "./oidc";

function idpSecret(): Uint8Array {
  return new TextEncoder().encode(process.env.MOCK_IDP_SECRET!);
}

// 로그인 개시: state/nonce 생성 → 단기 httpOnly 쿠키 저장 → authorize 경로 반환.
export async function startLogin(provider: string): Promise<string> {
  const state = generateState();
  const nonce = generateNonce();
  const cookieStore = await cookies();
  cookieStore.set(OIDC_TX_COOKIE, JSON.stringify({ state, nonce }), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });
  return buildAuthorizeUrl({
    clientId: OIDC_CONFIG.clientId,
    redirectUri: OIDC_CONFIG.redirectUri,
    state,
    nonce,
    provider,
  });
}

// 콜백 처리: state(CSRF) 검증 → 토큰 교환 → id_token nonce 검증 → userinfo 로 CI 획득.
export async function completeLogin(
  code: string,
  state: string,
): Promise<{ ci: string } | undefined> {
  const cookieStore = await cookies();
  const tx = cookieStore.get(OIDC_TX_COOKIE)?.value;
  cookieStore.delete(OIDC_TX_COOKIE);
  if (!tx) return undefined;

  const { state: expectedState, nonce } = JSON.parse(tx) as {
    state: string;
    nonce: string;
  };
  if (state !== expectedState) return undefined; // CSRF 방어

  // code → token (서버-서버)
  const tokenRes = await fetch(`${OIDC_CONFIG.baseUrl}/idp/token`, {
    method: "POST",
    body: new URLSearchParams({ code }),
  });
  if (!tokenRes.ok) return undefined;
  const { access_token, id_token } = (await tokenRes.json()) as {
    access_token: string;
    id_token: string;
  };

  // id_token 서명 + nonce 검증
  try {
    const { payload } = await jwtVerify(id_token, idpSecret());
    if (payload.nonce !== nonce) return undefined;
  } catch {
    return undefined;
  }

  // userinfo 로 CI
  const uiRes = await fetch(`${OIDC_CONFIG.baseUrl}/idp/userinfo`, {
    headers: { authorization: `Bearer ${access_token}` },
  });
  if (!uiRes.ok) return undefined;
  const { data } = (await uiRes.json()) as { data: { ci: string } };
  return { ci: data.ci };
}
```

- [ ] **Step 3: 검증 후 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add src/features/auth/session.ts src/features/auth/oidc-client.ts
git commit -m "feat: add RP session helpers and OIDC client (server-only)"
```

---

## Task 9: RP 조회 · 액션 · 스키마 · 공개 배럴

**Files:**
- Create: `src/features/auth/queries.ts`
- Create: `src/features/auth/schema.ts`
- Create: `src/features/auth/actions.ts`
- Create: `src/features/auth/index.ts`

**Interfaces:**
- Consumes: `createCacheableClient`(주의: CI 조회는 캐시 금지 → 비캐시 server client 사용), `startLogin`/`clearSession`/`getSession`.
- Produces (배럴 `@/features/auth`):
  - `getSubscriberByCi(ci: string): Promise<{ id: string; name: string } | undefined>`
  - `loginSchema` (Zod)
  - `loginAction(formData: FormData): Promise<void>`, `logoutAction(): Promise<void>`
  - 재노출: `getSession`, `SessionClaims`, `verifySessionToken`, `SESSION_COOKIE`

- [ ] **Step 1: queries.ts 작성 (CI 조회 — 캐시 금지)**

```ts
import "server-only";

import { createServerClient } from "@/lib/supabase/server";

// CI → subscriber 조회. 인증 경계라 캐시하지 않는다(요청별 세션 의존).
export async function getSubscriberByCi(
  ci: string,
): Promise<{ id: string; name: string } | undefined> {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name")
    .eq("ci", ci)
    .maybeSingle();

  if (error) throw new Error(`가입자 조회 실패: ${error.message}`);
  if (!data) return undefined;
  return { id: data.id, name: data.name };
}
```

- [ ] **Step 2: schema.ts 작성**

```ts
import { z } from "zod";

// 로그인 제공자 선택 검증. 현재는 'pass' 가상 제공자 하나.
export const loginSchema = z.object({
  provider: z.enum(["pass"]).default("pass"),
});
```

- [ ] **Step 3: actions.ts 작성**

```ts
"use server";

import { redirect } from "next/navigation";

import { startLogin } from "./oidc-client";
import { loginSchema } from "./schema";
import { clearSession } from "./session";

// 로그인 개시 Server Action: state/nonce 쿠키 설정 후 authorize 로 리다이렉트.
export async function loginAction(formData: FormData): Promise<void> {
  const parsed = loginSchema.parse({
    provider: formData.get("provider") ?? "pass",
  });
  const url = await startLogin(parsed.provider);
  redirect(url);
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/login");
}
```

- [ ] **Step 4: 공개 배럴 index.ts 작성**

```ts
// auth 공개 API. 외부(app·proxy)는 이 배럴로만 import.
export { getSession, createSession, clearSession } from "./session";
export { getSubscriberByCi } from "./queries";
export { completeLogin } from "./oidc-client";
export { loginAction, logoutAction } from "./actions";
export { verifySessionToken } from "./jwt";
export { SESSION_COOKIE } from "./constants";
export type { SessionClaims } from "./types";
```

- [ ] **Step 5: 검증 후 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add src/features/auth/queries.ts src/features/auth/schema.ts src/features/auth/actions.ts src/features/auth/index.ts
git commit -m "feat: add auth queries, login/logout actions, schema, public barrel"
```

---

## Task 10: 로그인 페이지 · 컴포넌트

**Files:**
- Create: `src/features/auth/components/LoginButtons.tsx`
- Create: `src/app/(auth)/login/page.tsx`

**Interfaces:**
- Consumes: `loginAction` from `@/features/auth`.
- Produces: `/login` 라우트(제공자 선택 폼 → `loginAction`).

- [ ] **Step 1: LoginButtons 컴포넌트**

`src/features/auth/components/LoginButtons.tsx`:

```tsx
import { loginAction } from "@/features/auth";

// 가상 간편인증 제공자 선택 버튼. Server Component + form action.
export function LoginButtons(): React.ReactElement {
  return (
    <form action={loginAction} className="flex flex-col gap-3">
      <input type="hidden" name="provider" value="pass" />
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        PASS 간편인증으로 로그인 (가상)
      </button>
    </form>
  );
}
```

- [ ] **Step 2: 로그인 페이지**

`src/app/(auth)/login/page.tsx`:

```tsx
import { LoginButtons } from "@/features/auth/components/LoginButtons";

// 로그인 화면. (auth) route group — 대시보드 셸과 분리된 단순 레이아웃.
export default function LoginPage(): React.ReactElement {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">퇴직연금 대시보드</h1>
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          본인 명의 간편인증으로 로그인하세요.
        </p>
      </div>
      <LoginButtons />
    </main>
  );
}
```

> 참고: `LoginButtons` 는 컴포넌트 파일이지만 배럴이 아닌 직접 경로로 import 한다(컴포넌트는 배럴에 안 넣음 — 기존 `pension/components/AccountCard` 패턴과 동일하게 배럴 재노출도 가능하나 여기선 직접 경로 사용). 일관성을 위해 `auth/index.ts` 에 `export { LoginButtons }` 를 추가해도 된다.

- [ ] **Step 3: 빌드 게이트**

Run: `pnpm build`
Expected: 성공. `/login` 라우트 생성.

- [ ] **Step 4: 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add "src/app/(auth)" src/features/auth/components/LoginButtons.tsx
git commit -m "feat: add login page and provider buttons"
```

---

## Task 11: RP 콜백 Route Handler (플로 결선)

**Files:**
- Create: `src/app/auth/callback/route.ts`

**Interfaces:**
- Consumes: `completeLogin`, `getSubscriberByCi`, `createSession` from `@/features/auth`.
- Produces: `/auth/callback?code=&state=` → 세션 발급 후 `/` 로 리다이렉트. 실패 시 `/login?error=` 로.

- [ ] **Step 1: 콜백 라우트 작성**

`src/app/auth/callback/route.ts`:

```ts
import {
  completeLogin,
  createSession,
  getSubscriberByCi,
} from "@/features/auth";

import type { NextRequest } from "next/server";

// OIDC 콜백: state 검증 → 토큰 교환 → CI → subscriber → 세션 발급.
export async function GET(request: NextRequest): Promise<Response> {
  const sp = request.nextUrl.searchParams;
  const code = sp.get("code");
  const state = sp.get("state");

  const fail = (reason: string): Response =>
    Response.redirect(new URL(`/login?error=${reason}`, request.url));

  if (!code || !state) return fail("invalid");

  const result = await completeLogin(code, state);
  if (!result) return fail("auth");

  const subscriber = await getSubscriberByCi(result.ci);
  if (!subscriber) return fail("nouser");

  await createSession({
    sub: subscriber.id,
    ci: result.ci,
    name: subscriber.name,
  });

  return Response.redirect(new URL("/", request.url));
}
```

- [ ] **Step 2: 빌드 게이트**

Run: `pnpm build`
Expected: 성공. `/auth/callback` 가 ƒ(Dynamic).

- [ ] **Step 3: 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add src/app/auth/callback/route.ts
git commit -m "feat: add OIDC callback route that issues RP session"
```

---

## Task 12: proxy 보호 · 레이아웃 신원 표시(로그인 가시화)

**Files:**
- Create: `src/proxy.ts`
- Create: `src/features/auth/components/SessionBadge.tsx`
- Modify: `src/app/(dashboard)/layout.tsx`

**Interfaces:**
- Consumes: `verifySessionToken`, `SESSION_COOKIE`, `getSession`, `logoutAction`.
- Produces: 보호된 `/`·`/accounts/*` (미인증 → `/login`), 헤더에 세션 사용자 이름 + 로그아웃.

- [ ] **Step 1: proxy.ts 작성 (nodejs 런타임 고정 — runtime 설정 금지)**

`src/proxy.ts`:

```ts
import { NextResponse } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/features/auth";

import type { NextRequest } from "next/server";

// 보호 라우트 1차 방어선: 세션 JWT 검증. 무효 시 /login 으로.
// proxy 는 nodejs 런타임(Next 16 기본). 공유 가변 상태에 의존하지 않는다(검증만).
// ⚠️ proxy 만 신뢰하지 말 것 — Server Action/조회에서도 세션을 재확인한다(spec 6장).
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = new TextEncoder().encode(process.env.SESSION_SECRET!);
  const claims = token ? await verifySessionToken(token, secret) : undefined;

  if (!claims) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

// route group (dashboard) 의 실제 경로 '/' 와 '/accounts/*' 만 보호.
export const config = {
  matcher: ["/", "/accounts/:path*"],
};
```

- [ ] **Step 2: SessionBadge 컴포넌트 (세션에서 신원 — Suspense 대상)**

`src/features/auth/components/SessionBadge.tsx`:

```tsx
import { getSession, logoutAction } from "@/features/auth";

// 로그인한 사용자 이름 + 로그아웃. getSession 은 cookies() 의존이라
// 레이아웃에서 <Suspense> 로 감싸 호출한다(cacheComponents).
export async function SessionBadge(): Promise<React.ReactElement> {
  const session = await getSession();
  return (
    <div className="flex items-center gap-3 text-sm text-black/60 dark:text-white/60">
      <span>{session ? `${session.name}님` : "게스트"}</span>
      <form action={logoutAction}>
        <button type="submit" className="underline hover:no-underline">
          로그아웃
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 3: 레이아웃 수정 — 캐시된 getSubscriber 대신 세션 신원 표시**

`src/app/(dashboard)/layout.tsx` 전체를 다음으로 교체:

```tsx
import { Suspense } from "react";

import Link from "next/link";

import { SessionBadge } from "@/features/auth/components/SessionBadge";

// 대시보드 공통 셸. 헤더의 신원은 세션에서 읽는다(로그인 결과가 관찰되도록).
// getSession 은 런타임(cookies) 데이터라 <Suspense> 안쪽에서 호출한다.
export default function DashboardLayout(props: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-5">
      <header className="flex items-center justify-between border-b border-black/10 py-5 dark:border-white/15">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          퇴직연금 대시보드
        </Link>
        <Suspense
          fallback={
            <span className="text-sm text-black/40 dark:text-white/40">…</span>
          }
        >
          <SessionBadge />
        </Suspense>
      </header>
      <main className="flex-1 py-8">{props.children}</main>
    </div>
  );
}
```

- [ ] **Step 4: 빌드 게이트 (proxy + 레이아웃 런타임 데이터)**

Run: `pnpm build`
Expected: 성공. 프리렌더 에러 없음(레이아웃의 세션 읽기가 Suspense 안에 있음).

- [ ] **Step 5: 커밋**

Run: `pnpm typecheck && pnpm lint`

```bash
git add src/proxy.ts src/features/auth/components/SessionBadge.tsx "src/app/(dashboard)/layout.tsx"
git commit -m "feat: protect dashboard via proxy and show session identity"
```

---

## Task 13: 엔드투엔드 수동 검증 · ROADMAP · 학습 문서 08

**Files:**
- Modify: `docs/ROADMAP.md`
- Create: `docs/learning/08-mock-fintech-auth.html`
- Modify: `docs/learning/index.html`

**Interfaces:**
- Consumes: 완성된 로그인 플로.

- [ ] **Step 1: 프로덕션 서버로 전체 플로 수동 검증**

```bash
pnpm build && pnpm start
```

브라우저에서 확인(또는 사용자에게 확인 요청):
1. `http://localhost:3000/` 접속 → proxy 가 `/login` 으로 리다이렉트.
2. `/login` 에서 "PASS 간편인증으로 로그인" 클릭 → `/idp/authorize` 승인 화면.
3. "인증하고 동의" → `/auth/callback` 경유 → `/` 대시보드, 헤더에 **김퇴직님** + 로그아웃 표시.
4. 로그아웃 클릭 → `/login` 으로, 다시 `/` 접근 시 재로그인 요구.

Expected: 위 4단계 모두 통과. (실패 시 `NEXT_PRIVATE_DEBUG_CACHE=1` 없이도 서버 로그로 원인 추적.)

- [ ] **Step 2: CSRF/단일사용 경계 수동 확인**

- `/auth/callback?code=fake&state=fake` 직접 접근 → `/login?error=auth` 로.
- 동일 `code` 로 `/idp/token` 두 번 POST → 두 번째 400.

- [ ] **Step 3: 전체 자동 테스트 + 게이트**

Run: `pnpm test && pnpm typecheck && pnpm lint && pnpm build`
Expected: 모두 통과.

- [ ] **Step 4: ROADMAP 갱신**

`docs/ROADMAP.md` Phase 4 체크리스트에서 다음을 `[x]` 로:
- `서버에서 getUser()...` → 본 슬라이스는 자체 JWT 세션이므로 "세션 검증(jose verify)"로 대체 명시
- `proxy.ts 세션 갱신/보호`, `route 보호(미인증 → /login)` 체크
- "인증 학습 슬라이스" 재개 지점에 **슬라이스 1 완료, 다음은 슬라이스 2(가입·본인확인·실명확인)** 기록.

- [ ] **Step 5: 학습 문서 08 작성**

`docs/learning/08-mock-fintech-auth.html` — 기존 학습 문서 구조(`assets/style.css`, hero/numtag/docnav) 따름. 내용:
- 문서 07 개념 ↔ 실제 구현 대조(OAuth2/OIDC authorize→code→token→userinfo→세션).
- 플로 다이어그램(RP ↔ Mock IdP 경계, state/nonce/CI 흐름).
- `server-only` 분리, `cacheComponents` 하에서 cookies/searchParams Suspense 처리, proxy+서버 이중 검증.
- 한계 명시: A안은 `auth.uid()` RLS 미적용 → 본인-계좌 격리는 슬라이스 2의 서버측 `subscriber_id` 필터로.

- [ ] **Step 6: index.html 목차에 08 추가**

`docs/learning/index.html` 에 08 항목(상태 "완료") 추가.

- [ ] **Step 7: 최종 커밋**

```bash
git add docs/ROADMAP.md docs/learning/08-mock-fintech-auth.html docs/learning/index.html
git commit -m "docs: roadmap update and learning doc 08 for mock OIDC login"
```

---

## Self-Review

**Spec 커버리지(슬라이스 1 범위):**
- §3 A안(자체 Mock IdP + JWT 세션) → Task 3·8(jose)·5·6(IdP). ✓
- §5 폴더구조(auth/mock-idp/app/proxy) → Task 3~12. ✓
- §6 데이터(ci 컬럼·시드·CI→subscriber·JWT 클레임) → Task 2·9·8. ✓
- §7 플로 B(간편인증 로그인 7단계) → Task 7·8·11. ✓ / 플로 C(보호·로그아웃) → Task 12·9. ✓
- §8 기술(jose·zod·env·proxy nodejs·async cookies 검증) → Task 1·8·12, 사전 문서검증 완료. ✓
- §9 에러처리(state 불일치·코드 만료/재사용·세션 무효 → /login) → Task 5·8·11·12. ✓
- §10 테스트(JWT 왕복·OIDC state/nonce·코드 단일사용) → Task 3·4·5 TDD. ✓ (E2E Playwright 는 spec대로 후속.)
- §11 학습 문서 08 → Task 13. ✓
- **슬라이스 2(가입·본인확인·CI/DI 생성·비대면 실명확인)는 범위 외** — 별도 계획. `ci.ts` 해시 생성·`identity.ts`·`verification.ts`·`/signup` 은 이 계획에 없음(의도적).

**플레이스홀더 스캔:** 모든 코드 스텝에 실제 코드 포함. "적절히 처리" 류 없음. ✓

**타입 일관성:** `SessionClaims{sub,ci,name}` 전 구간 동일. `completeLogin→{ci}`, `getSubscriberByCi→{id,name}`, `createSession(SessionClaims)` 시그니처 일치. `MOCK_CI` 상수 단일 출처(constants.ts) → store.ts·DB 시드 동일 값. ✓

**알려진 거친 부분(실행 중 확인):** Task 5 의 store.ts 가 `@/features/auth/constants` 를 직접 import(동일 슬라이스 내 상수 공유). 배럴 경유가 아니지만 순수 상수라 허용. 더 엄격히 하려면 `MOCK_CI` 를 mock-idp 자체 상수로 두는 것도 가능.
