# Mock 금융권 인증 슬라이스 3 (RBAC · 본인 계좌만 · 세션 갱신) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 다중 사용자 로그인으로 본인 계좌 격리(서버 `subscriber_id` 필터 + per-subscriber 캐시) · 역할 기반 접근(`member`/`admin`, `/admin` 게이트) · sliding 세션 갱신을 구현해 Phase 4 인증을 마무리한다.

**Architecture:** 기존 A안(자체 JWT 세션) 위에 인가 경계를 얹는다. 순수 로직(`shouldRefreshSession`·jwt role)은 Vitest TDD; 세션·DB·proxy 는 server-only. 캐시된 조회는 `subscriberId` 를 인자로 받아 캐시 키를 사용자별로 분리(세션은 캐시 밖에서 읽어 식별자만 주입). 격리·권한을 *눈에 보이게* 하려고 Mock IdP 를 사용자 3명으로 확장한다.

**Tech Stack:** Next.js 16.2.9(App Router, cacheComponents, proxy nodejs), React 19.2.4, TypeScript strict, `jose`(HS256 세션 재사용), Supabase(role 컬럼·service_role), Vitest.

## Global Constraints

- **소스 루트 `src/`**; 도메인은 `src/features/<domain>/`; `@/*` → `src/`. (AGENTS.md)
- **외부는 feature 공개 배럴(`@/features/auth`·`@/features/pension`·`@/features/mock-idp`)로만 import. 내부 경로 직접 참조 금지.** 단, **`'use client'` 컴포넌트는 pension 배럴 금지**(server-only `queries.ts` 재export → 클라 번들 유입); client 는 상대경로/`@/lib/*`.
- **의존 단방향**: `lib`·`features/auth` → `features/pension` → `app`. `app/`은 조립만.
- **서버 전용 모듈 상단 `import "server-only";`**; 순수 로직(`jwt.ts` 등)에는 금지(Vitest 가능해야).
- **모든 인가 경계는 서버에서 재확인**(proxy 만 믿지 않음): 페이지/액션/쿼리에서 `getSession()` 로 role·소유권 검사.
- 들여쓰기 2칸, 한글 주석, strict(`any` 금지), 함수 반환 타입 명시, `null` 대신 `undefined`. 사용자 메시지 한국어.
- **캐시된 조회는 `subscriberId` 를 인자로** 받아 `cacheTag(광역, \`...-${subscriberId}\`)`. 세션/`cookies()` 를 `use cache` 안에서 호출 금지(캐시 가능 클라이언트 유지).
- **쓰기·관리자 조회는 `service_role`**(`@/lib/supabase/service`, server-only). 시크릿 커밋 금지.
- **정규 시드 값(코드·SQL 일치 필수)**:
  - 김퇴직: ci `MOCK-CI-KIMTOIJIK-0001`, role `member` (기존, role 만 부여).
  - 이영희: ci `MOCK-CI-LEEYOUNGHEE-0002`, role `member`, 본인 DC·IRP 계좌.
  - 관리자: ci `MOCK-CI-ADMIN-0003`, role `admin`, 계좌 없음.
- **세션 갱신 임계값**: `SESSION_REFRESH_THRESHOLD_SEC = 15 * 60`.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>` 한 줄.
- 검증: 순수 로직 `pnpm test`; 변경 후 `pnpm typecheck && pnpm lint`; proxy/PPR 영향 시 `pnpm build`. **모든 태스크는 green(typecheck/lint 통과)으로 끝낸다.**

## 범위 경계
- 포함: 본인 계좌만(캐시 재설계) · RBAC(member/admin, /admin 조회, proxy 게이트) · sliding 세션 · Mock IdP 3인.
- 제외(스트레치): 실제 `auth.uid()` RLS·Supabase JWT, 관리자 편집, 계좌/상품 추가삭제, 리프레시 토큰 회전.

## File Structure

**생성**
- `src/features/auth/session-policy.test.ts` — `shouldRefreshSession` 테스트.
- `src/features/pension/admin.ts` (server-only) — `getAllSubscribersWithAccounts`(service_role).
- `src/app/(dashboard)/admin/page.tsx` — 관리자 전용 조회(조립만).
- `docs/learning/11-authz-rls-rbac-session.html`

**수정**
- `src/features/auth/types.ts` — `SessionClaims.role`.
- `src/features/auth/jwt.ts` — sign/verify role + `shouldRefreshSession`.
- `src/features/auth/jwt.test.ts` — claims 에 role + role 케이스.
- `src/features/auth/constants.ts` — `MOCK_CI_LEE`·`MOCK_CI_ADMIN`·`SESSION_REFRESH_THRESHOLD_SEC`.
- `src/features/auth/queries.ts` — `getSubscriberByCi` 가 role 반환.
- `src/app/auth/callback/route.ts` — 세션에 role.
- `src/features/auth/index.ts` — 신규 공개 심볼.
- `src/proxy.ts` — sliding 갱신 + `/admin` 게이트 + matcher.
- `src/features/mock-idp/store.ts` — `MOCK_IDP_USERS`(3인).
- `src/features/mock-idp/index.ts` — 배럴.
- `src/app/idp/authorize/page.tsx` — 사용자 선택 라디오.
- `src/app/idp/approve/route.ts` — 선택 사용자 CI.
- `src/features/pension/queries.ts` — `getAccounts(subscriberId, type?)`, `getSubscriberById(subscriberId)`.
- `src/features/pension/index.ts` — admin export.
- `src/app/(dashboard)/page.tsx`·`settings/page.tsx`·`accounts/[accountId]/page.tsx` — 본인 스코프·소유권.
- `src/features/auth/components/SessionBadge.tsx` — admin 링크.
- DB: `subscribers.role` 마이그레이션 + 이영희·관리자·계좌 시드 + 타입 재생성.
- `docs/learning/index.html`, `docs/ROADMAP.md`.

---

## Task 1: DB — `role` 컬럼 + 다중 사용자 시드 + 타입 재생성

**Files:**
- DB (Supabase 클라우드, project_id `tlruulznrzdccmrplcjf`)
- Modify: `src/types/supabase.ts` (재생성)

**Interfaces:**
- Produces: `subscribers.role text not null default 'member'` (check member|admin). 이영희(member)+계좌, 관리자(admin) 시드. `Database` 타입에 `role`.

> Supabase MCP 도구 사용(스키마·시드의 정규 경로 — 슬라이스 1/2 와 동일). 먼저 로드:
> `ToolSearch` query `select:mcp__supabase__apply_migration,mcp__supabase__execute_sql,mcp__supabase__list_tables,mcp__supabase__generate_typescript_types`
> ⚠️ **시드는 공유 클라우드 DB 의 row 쓰기**다. MCP 경로는 슬라이스 1 에서 CI 시드로 검증됐다. 만약 자동 모드가 쓰기를 **차단(deny)** 하면 우회하지 말고 BLOCKED 로 에스컬레이션할 것(컨트롤러가 처리). 시드 migration 은 **1회만** 적용(계좌/holdings insert 에는 conflict 가드가 없음).

- [ ] **Step 1: 현재 스키마 확인**

`mcp__supabase__list_tables`(schemas `["public"]`) 로 `subscribers` 에 `role` 없음 확인.

- [ ] **Step 2: role 컬럼 마이그레이션**

`mcp__supabase__apply_migration` name `add_role_to_subscribers`:
```sql
alter table public.subscribers
  add column role text not null default 'member'
  check (role in ('member', 'admin'));
```

- [ ] **Step 3: 다중 사용자 + 계좌 시드 (1회)**

`mcp__supabase__apply_migration` name `seed_slice3_users`:
```sql
insert into public.subscribers (name, employer, ci, role) values
  ('이영희', '미래에셋', 'MOCK-CI-LEEYOUNGHEE-0002', 'member'),
  ('관리자', '운영팀',   'MOCK-CI-ADMIN-0003',       'admin')
on conflict (ci) do nothing;

with lee as (select id from public.subscribers where ci = 'MOCK-CI-LEEYOUNGHEE-0002'),
ins as (
  insert into public.pension_accounts
    (subscriber_id, type, institution, account_number, reserve, principal, opened_at)
  select lee.id, v.type::pension_type, v.institution, v.account_number, v.reserve, v.principal, v.opened_at
  from lee, (values
    ('DC',  '미래에셋증권', 'LEE-DC-001',  18000000, 15000000, '2021-04-01'),
    ('IRP', '미래에셋증권', 'LEE-IRP-001', 9000000,  8000000,  '2022-09-01')
  ) as v(type, institution, account_number, reserve, principal, opened_at)
  returning id, type
)
insert into public.holdings (account_id, name, category, principal, evaluation, weight)
select ins.id, h.name, h.category::product_category, h.principal, h.evaluation, h.weight
from ins, (values
  ('DC',  '글로벌배당주펀드', '펀드', 9000000, 10800000, 60),
  ('DC',  '단기채권펀드',     '펀드', 6000000, 7200000,  40),
  ('IRP', '코스피200 ETF',    'ETF',  8000000, 9000000,  100)
) as h(acc_type, name, category, principal, evaluation, weight)
where ins.type::text = h.acc_type;
```

- [ ] **Step 4: 적용 확인**

`mcp__supabase__execute_sql`:
```sql
select s.name, s.role, count(a.id) as accounts
from public.subscribers s
left join public.pension_accounts a on a.subscriber_id = s.id
group by s.name, s.role order by s.name;
```
Expected: 관리자(admin, 0), 김퇴직(member, 3), 이영희(member, 2).

- [ ] **Step 5: 타입 재생성**

`mcp__supabase__generate_typescript_types` 결과를 `src/types/supabase.ts` 에 덮어쓴다. `subscribers` Row/Insert/Update 에 `role` 포함 확인.

- [ ] **Step 6: 타입 검사**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/types/supabase.ts
git commit -m "$(cat <<'EOF'
feat: add subscribers.role and seed multi-user (이영희, 관리자)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: 세션 role end-to-end + `shouldRefreshSession` (TDD)

> role 을 타입·jwt·DB조회·callback·배럴까지 **한 커밋에 green 으로** 안착시킨다(중간 broken-build 창 방지).

**Files:**
- Modify: `src/features/auth/types.ts`
- Modify: `src/features/auth/jwt.ts`
- Modify: `src/features/auth/jwt.test.ts`
- Create: `src/features/auth/session-policy.test.ts`
- Modify: `src/features/auth/constants.ts`
- Modify: `src/features/auth/queries.ts`
- Modify: `src/app/auth/callback/route.ts`
- Modify: `src/features/auth/index.ts`

**Interfaces:**
- Produces:
  - `SessionClaims = { sub: string; ci: string; name: string; role: "member" | "admin" }`
  - `signSessionToken`/`verifySessionToken` 가 role 포함·검증(role 없거나 잘못되면 verify → undefined)
  - `shouldRefreshSession(expSec: number, nowSec: number, thresholdSec: number): boolean`
  - `getSubscriberByCi(ci): Promise<{ id: string; name: string; role: "member" | "admin" } | undefined>`
  - 상수 `MOCK_CI_LEE`·`MOCK_CI_ADMIN`·`SESSION_REFRESH_THRESHOLD_SEC`
  - 배럴 공개: `signSessionToken`·`shouldRefreshSession`·`SESSION_REFRESH_THRESHOLD_SEC`

- [ ] **Step 1: 타입 확장**

Modify `src/features/auth/types.ts`:
```ts
export type SessionClaims = {
  /** subscribers.id */
  sub: string;
  /** 연계정보(CI) */
  ci: string;
  /** 표시용 이름 */
  name: string;
  /** 권한 역할 */
  role: "member" | "admin";
};
```

- [ ] **Step 2: 실패 테스트 — `shouldRefreshSession`**

Create `src/features/auth/session-policy.test.ts`:
```ts
import { describe, expect, it } from "vitest";

import { shouldRefreshSession } from "./jwt";

const THRESHOLD = 15 * 60;

describe("shouldRefreshSession", () => {
  it("만료까지 임계값보다 많이 남으면 갱신 안 함", () => {
    expect(shouldRefreshSession(3600, 0, THRESHOLD)).toBe(false);
  });
  it("만료까지 임계값 이내면 갱신", () => {
    expect(shouldRefreshSession(600, 0, THRESHOLD)).toBe(true);
  });
  it("이미 만료된 토큰은 갱신 대상 아님", () => {
    expect(shouldRefreshSession(-10, 0, THRESHOLD)).toBe(false);
  });
});
```

- [ ] **Step 3: 실패 테스트 — jwt role**

Modify `src/features/auth/jwt.test.ts` — 기존 테스트들의 claims 객체에 `role: "member"` 를 추가하고(공통 claims 가 있으면 거기에), 아래 케이스 추가:
```ts
it("admin role 을 왕복 보존한다", async () => {
  const secret = new TextEncoder().encode("test-secret");
  const token = await signSessionToken(
    { sub: "s1", ci: "c1", name: "관리자", role: "admin" },
    secret,
  );
  const claims = await verifySessionToken(token, secret);
  expect(claims?.role).toBe("admin");
});

it("role 이 없는 토큰은 무효(undefined)", async () => {
  const secret = new TextEncoder().encode("test-secret");
  const { SignJWT } = await import("jose");
  const bad = await new SignJWT({ sub: "s1", ci: "c1", name: "n" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("1h")
    .sign(secret);
  expect(await verifySessionToken(bad, secret)).toBeUndefined();
});
```

- [ ] **Step 4: 실패 확인**

Run: `pnpm test src/features/auth/session-policy.test.ts src/features/auth/jwt.test.ts`
Expected: FAIL (`shouldRefreshSession` 없음 / role 미반영).

- [ ] **Step 5: jwt.ts 구현**

Modify `src/features/auth/jwt.ts`:
- `signSessionToken` payload 에 role:
```ts
  return new SignJWT({
    sub: claims.sub,
    ci: claims.ci,
    name: claims.name,
    role: claims.role,
  })
```
- `verifySessionToken` 검증을 role 포함으로 교체:
```ts
    if (
      typeof payload.sub === "string" &&
      typeof payload.ci === "string" &&
      typeof payload.name === "string" &&
      (payload.role === "member" || payload.role === "admin")
    ) {
      return {
        sub: payload.sub,
        ci: payload.ci,
        name: payload.name,
        role: payload.role,
      };
    }
    return undefined;
```
- 파일 끝에 헬퍼:
```ts
// sliding 세션: 만료까지 thresholdSec 이내(이미 만료 제외)면 재발급 대상.
export function shouldRefreshSession(
  expSec: number,
  nowSec: number,
  thresholdSec: number,
): boolean {
  const remaining = expSec - nowSec;
  return remaining > 0 && remaining <= thresholdSec;
}
```

- [ ] **Step 6: 상수 추가**

Modify `src/features/auth/constants.ts` — 파일 끝:
```ts
// 슬라이스 3 다중 사용자 CI(시드 값과 일치).
export const MOCK_CI_LEE = "MOCK-CI-LEEYOUNGHEE-0002";
export const MOCK_CI_ADMIN = "MOCK-CI-ADMIN-0003";

// sliding 세션: 만료까지 이 시간(초) 이내면 proxy 가 토큰을 재발급한다.
export const SESSION_REFRESH_THRESHOLD_SEC = 15 * 60;
```

- [ ] **Step 7: getSubscriberByCi 가 role 반환**

Modify `src/features/auth/queries.ts` — `getSubscriberByCi` 교체:
```ts
export async function getSubscriberByCi(
  ci: string,
): Promise<{ id: string; name: string; role: "member" | "admin" } | undefined> {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, role")
    .eq("ci", ci)
    .maybeSingle();

  if (error) throw new Error(`가입자 조회 실패: ${error.message}`);
  if (!data) return undefined;
  return { id: data.id, name: data.name, role: data.role as "member" | "admin" };
}
```

- [ ] **Step 8: callback 이 세션에 role 실음**

Modify `src/app/auth/callback/route.ts` — `createSession` 호출:
```ts
    await createSession({
      sub: subscriber.id,
      ci: result.ci,
      name: subscriber.name,
      role: subscriber.role,
    });
```

- [ ] **Step 9: 배럴 공개 심볼**

Modify `src/features/auth/index.ts`:
- jwt export 줄을 `export { verifySessionToken, signSessionToken, shouldRefreshSession } from "./jwt";` 로 확장.
- constants export 줄에 추가: `export { SESSION_COOKIE, SESSION_REFRESH_THRESHOLD_SEC } from "./constants";`

- [ ] **Step 10: 통과 확인 + 게이트**

Run: `pnpm test src/features/auth/session-policy.test.ts src/features/auth/jwt.test.ts && pnpm typecheck && pnpm lint`
Expected: 모두 PASS (role 이 end-to-end 로 배선되어 typecheck green).

- [ ] **Step 11: Commit**

```bash
git add src/features/auth/types.ts src/features/auth/jwt.ts src/features/auth/jwt.test.ts src/features/auth/session-policy.test.ts src/features/auth/constants.ts src/features/auth/queries.ts src/app/auth/callback/route.ts src/features/auth/index.ts
git commit -m "$(cat <<'EOF'
feat: add session role end-to-end and shouldRefreshSession helper

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: proxy — sliding 세션 갱신 + `/admin` role 게이트

**Files:**
- Modify: `src/proxy.ts`

**Interfaces:**
- Consumes: `verifySessionToken`, `signSessionToken`, `shouldRefreshSession`, `SESSION_COOKIE`, `SESSION_REFRESH_THRESHOLD_SEC`(배럴, Task 2).

> 단위 테스트 없음(proxy 통합; 순수 판정은 Task 2 에서 테스트됨). 검증은 typecheck + Task 7 런타임.

- [ ] **Step 1: proxy 재작성**

Replace `src/proxy.ts` 전체:
```ts
import { decodeJwt } from "jose";
import { NextResponse } from "next/server";

import {
  SESSION_COOKIE,
  SESSION_REFRESH_THRESHOLD_SEC,
  shouldRefreshSession,
  signSessionToken,
  verifySessionToken,
} from "@/features/auth";

import type { NextRequest } from "next/server";

// 보호 라우트 1차 방어선: 세션 JWT 검증 + 역할 게이트 + sliding 갱신.
// proxy 는 nodejs 런타임(Next 16 기본). ⚠️ proxy 만 신뢰 금지 — 페이지/액션/쿼리에서도 재확인.
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = new TextEncoder().encode(process.env.SESSION_SECRET!);
  const claims = token ? await verifySessionToken(token, secret) : undefined;

  if (!claims) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // RBAC: /admin 은 관리자만. 일반 사용자는 대시보드로.
  if (request.nextUrl.pathname.startsWith("/admin") && claims.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const response = NextResponse.next();

  // sliding 세션: 만료 임박 시 동일 클레임으로 재서명해 쿠키 갱신.
  const decoded = token ? decodeJwt(token) : undefined;
  const exp = typeof decoded?.exp === "number" ? decoded.exp : undefined;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    exp !== undefined &&
    shouldRefreshSession(exp, nowSec, SESSION_REFRESH_THRESHOLD_SEC)
  ) {
    const fresh = await signSessionToken(claims, secret);
    response.cookies.set(SESSION_COOKIE, fresh, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
    });
  }
  return response;
}

// (dashboard) 실제 경로 + 관리자 경로 보호.
export const config = {
  matcher: ["/", "/accounts/:path*", "/settings", "/admin"],
};
```

- [ ] **Step 2: 타입·린트·빌드**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: PASS. 빌드 요약에 `ƒ Proxy (Middleware)` 유지.

- [ ] **Step 3: Commit**

```bash
git add src/proxy.ts
git commit -m "$(cat <<'EOF'
feat: proxy role gate for /admin and sliding session refresh

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Mock IdP 다중 사용자 (store · authorize · approve)

**Files:**
- Modify: `src/features/mock-idp/store.ts`
- Modify: `src/features/mock-idp/index.ts`
- Modify: `src/app/idp/authorize/page.tsx`
- Modify: `src/app/idp/approve/route.ts`

**Interfaces:**
- Consumes: `MOCK_CI`, `MOCK_CI_LEE`, `MOCK_CI_ADMIN` from `@/features/auth/constants`(Task 2).
- Produces: `MOCK_IDP_USERS: ReadonlyArray<{ id: string; ci: string; name: string }>` (배럴 공개).

- [ ] **Step 1: store 다중 사용자**

Modify `src/features/mock-idp/store.ts`:
- import: `import { MOCK_CI, MOCK_CI_ADMIN, MOCK_CI_LEE } from "@/features/auth/constants";`
- 기존 `MOCK_IDP_USER`(단수) 정의를 교체:
```ts
// Mock 간편인증 제공자가 인증해 주는 가상 사용자들(3인). 각 CI 는 시드된 subscriber 로 매핑.
export const MOCK_IDP_USERS = [
  { id: "idp-user-001", ci: MOCK_CI, name: "김퇴직" },
  { id: "idp-user-002", ci: MOCK_CI_LEE, name: "이영희" },
  { id: "idp-user-003", ci: MOCK_CI_ADMIN, name: "관리자" },
] as const;
```

- [ ] **Step 2: 배럴 갱신**

Modify `src/features/mock-idp/index.ts` — `MOCK_IDP_USER` export 를 교체:
```ts
export { issueCode, MOCK_IDP_USERS } from "./store";
```

- [ ] **Step 3: authorize 라디오**

Modify `src/app/idp/authorize/page.tsx` — 상단 import `import { MOCK_IDP_USERS } from "@/features/mock-idp";`. `ApproveForm` 의 hidden inputs 다음, 안내 문구 위에 삽입:
```tsx
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">인증할 사용자 (가상)</legend>
        {MOCK_IDP_USERS.map((u, i) => (
          <label key={u.id} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="user"
              value={u.id}
              defaultChecked={i === 0}
            />
            {u.name}
          </label>
        ))}
      </fieldset>
```

- [ ] **Step 4: approve 가 선택 CI 발급**

Modify `src/app/idp/approve/route.ts`:
- import: `import { issueCode, MOCK_IDP_USERS } from "@/features/mock-idp";`
- `nonce` 파싱·검증 이후, `issueCode` 의 ci 를 선택 사용자로:
```ts
  const userId = String(form.get("user") ?? "");
  const user =
    MOCK_IDP_USERS.find((u) => u.id === userId) ?? MOCK_IDP_USERS[0];

  const code = issueCode({
    ci: user.ci,
    nonce,
    clientId,
    redirectUri,
  });
```
(기존 `MOCK_IDP_USER.ci` 줄을 위 블록으로 교체. 나머지 유지.)

- [ ] **Step 5: 타입·린트·빌드**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: PASS (`MOCK_IDP_USER` 잔존 참조 없음).

- [ ] **Step 6: Commit**

```bash
git add src/features/mock-idp/store.ts src/features/mock-idp/index.ts src/app/idp/authorize/page.tsx src/app/idp/approve/route.ts
git commit -m "$(cat <<'EOF'
feat: mock IdP multi-user selection (김퇴직, 이영희, 관리자)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: 본인 계좌만 — per-subscriber 캐시 재설계 + 소유권 검사

**Files:**
- Modify: `src/features/pension/queries.ts`
- Modify: `src/app/(dashboard)/page.tsx`
- Modify: `src/app/(dashboard)/settings/page.tsx`
- Modify: `src/app/(dashboard)/accounts/[accountId]/page.tsx`

**Interfaces:**
- Consumes: `getSession`(`@/features/auth`).
- Produces (시그니처 변경):
  - `getAccounts(subscriberId: string, type?: PensionType): Promise<PensionAccount[]>`
  - `getSubscriberById(subscriberId: string): Promise<Subscriber | undefined>` (기존 `getSubscriber` 대체)

- [ ] **Step 1: queries (per-subscriber 캐시)**

Modify `src/features/pension/queries.ts`:
- `getSubscriber()` 를 `getSubscriberById` 로 교체:
```ts
/** 가입자 단건 조회(본인). subscriberId 가 캐시 키에 포함되어 사용자별 분리. */
export async function getSubscriberById(
  subscriberId: string,
): Promise<Subscriber | undefined> {
  "use cache";
  cacheLife("hours");
  cacheTag("subscriber", `subscriber-${subscriberId}`);

  const supabase = createCacheableClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, employer")
    .eq("id", subscriberId)
    .maybeSingle();

  if (error) throw new Error(`가입자 조회 실패: ${error.message}`);
  if (!data) return undefined;
  return { id: data.id, name: data.name, employer: data.employer };
}
```
- `getAccounts` 에 `subscriberId` 첫 인자 추가 + 필터 + per-subscriber 태그:
```ts
/** 본인 계좌 조회(subscriberId 로 필터). 선택적으로 제도 유형. */
export async function getAccounts(
  subscriberId: string,
  type?: PensionType,
): Promise<PensionAccount[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("accounts", `accounts-${subscriberId}`);

  const supabase = createCacheableClient();
  let query = supabase
    .from("pension_accounts")
    .select(ACCOUNT_SELECT)
    .eq("subscriber_id", subscriberId)
    .order("opened_at", { ascending: true })
    .order("weight", { ascending: false, referencedTable: "holdings" });

  if (type) query = query.eq("type", type);

  const { data, error } = await query;
  if (error) throw new Error(`계좌 조회 실패: ${error.message}`);
  return data.map(toAccount);
}
```
(`getAccountById` 는 그대로.)

- [ ] **Step 2: 대시보드 — 본인 계좌만**

Modify `src/app/(dashboard)/page.tsx` — import 에 `getSession`(`@/features/auth`) 추가. `DashboardContent` 의 조회부 교체:
```tsx
  const session = await getSession();
  if (!session) return null; // proxy 가 막지만 방어적으로
  const accounts = await getAccounts(session.sub, selected);
  const total = sumReserve(accounts);
```
(기존 `const accounts = await getAccounts(selected);` 한 줄을 위로 교체. JSX 유지.)

- [ ] **Step 3: settings — 본인 가입자**

Modify `src/app/(dashboard)/settings/page.tsx`:
- import 를 `getSubscriberById` 로 바꾸고 `getSession`(`@/features/auth`)·`import { redirect } from "next/navigation";` 추가.
- `SettingsForm` 교체:
```tsx
async function SettingsForm(): Promise<React.ReactElement> {
  const session = await getSession();
  if (!session) redirect("/login");
  const subscriber = await getSubscriberById(session.sub);
  if (!subscriber) redirect("/login");
  return (
    <SubscriberEditForm
      defaultName={subscriber.name}
      defaultEmployer={subscriber.employer}
    />
  );
}
```

- [ ] **Step 4: 계좌 상세 — 소유권 검사**

Modify `src/app/(dashboard)/accounts/[accountId]/page.tsx` — import 에 `getSession`(`@/features/auth`) 추가. `if (!account) notFound();` 다음에 삽입:
```tsx
  // 본인 계좌 또는 관리자만 열람(서버측 인가 — proxy 보완).
  const session = await getSession();
  if (!session) notFound();
  if (account.subscriberId !== session.sub && session.role !== "admin") {
    notFound();
  }
```

- [ ] **Step 5: 타입·린트·빌드**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: PASS. `/`·`/accounts/[accountId]`·`/settings` ◐ PPR, 프리렌더 위반 없음.

- [ ] **Step 6: Commit**

```bash
git add src/features/pension/queries.ts "src/app/(dashboard)/page.tsx" "src/app/(dashboard)/settings/page.tsx" "src/app/(dashboard)/accounts/[accountId]/page.tsx"
git commit -m "$(cat <<'EOF'
feat: scope accounts/subscriber to session (own-data only, per-subscriber cache)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: RBAC — 관리자 조회 (`admin.ts` · `/admin` · SessionBadge 링크)

**Files:**
- Create: `src/features/pension/admin.ts`
- Modify: `src/features/pension/index.ts`
- Create: `src/app/(dashboard)/admin/page.tsx`
- Modify: `src/features/auth/components/SessionBadge.tsx`

**Interfaces:**
- Consumes: `createServiceClient`(`@/lib/supabase/service`); `getSession`(`@/features/auth`); `formatKRW`(`@/lib/format`).
- Produces (배럴): `getAllSubscribersWithAccounts(): Promise<AdminSubscriberRow[]>`; `AdminSubscriberRow = { id: string; name: string; role: string; accountCount: number; totalReserve: number }`.

- [ ] **Step 1: admin 조회 (service_role, server-only)**

Create `src/features/pension/admin.ts`:
```ts
import "server-only";

import { createServiceClient } from "@/lib/supabase/service";

export type AdminSubscriberRow = {
  id: string;
  name: string;
  role: string;
  accountCount: number;
  totalReserve: number;
};

// 관리자 전용: 전체 가입자 + 계좌 요약. service_role(RLS 우회), 캐시하지 않음.
export async function getAllSubscribersWithAccounts(): Promise<
  AdminSubscriberRow[]
> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, role, pension_accounts (reserve)")
    .order("name", { ascending: true });

  if (error) throw new Error(`관리자 조회 실패: ${error.message}`);

  return (data ?? []).map((s) => {
    const accounts = s.pension_accounts ?? [];
    return {
      id: s.id,
      name: s.name,
      role: s.role,
      accountCount: accounts.length,
      totalReserve: accounts.reduce((sum, a) => sum + a.reserve, 0),
    };
  });
}
```
> 참고: 중첩 `pension_accounts (reserve)` 는 supabase-js 가 배열로 추론한다. 만약 추론 타입과 `.reduce` 가 충돌하면 `as` 강제 대신 추론 형태에 맞춰 조정할 것(lint `any` 금지).

- [ ] **Step 2: 배럴 export**

Modify `src/features/pension/index.ts` — `export * from "./queries";` 아래:
```ts
export { getAllSubscribersWithAccounts } from "./admin";
export type { AdminSubscriberRow } from "./admin";
```

- [ ] **Step 3: `/admin` 라우트(조립만)**

Create `src/app/(dashboard)/admin/page.tsx`:
```tsx
import { Suspense } from "react";

import { getSession } from "@/features/auth";
import { getAllSubscribersWithAccounts } from "@/features/pension";
import { formatKRW } from "@/lib/format";

// 관리자 전용 조회. proxy 가 1차로 막지만 페이지에서도 role 재확인(방어 심도).
export default function AdminPage(): React.ReactElement {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">관리자 — 전체 가입자</h1>
      <Suspense fallback={<p className="text-sm text-black/60">불러오는 중…</p>}>
        <AdminTable />
      </Suspense>
    </div>
  );
}

async function AdminTable(): Promise<React.ReactElement> {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return <p className="text-sm text-red-600">관리자만 접근할 수 있습니다.</p>;
  }
  const rows = await getAllSubscribersWithAccounts();
  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-black/10 text-black/60 dark:border-white/15">
        <tr>
          <th className="py-2">이름</th>
          <th className="py-2">역할</th>
          <th className="py-2">계좌 수</th>
          <th className="py-2 text-right">적립금 합계</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-black/5 dark:border-white/10">
            <td className="py-2">{r.name}</td>
            <td className="py-2">{r.role}</td>
            <td className="py-2">{r.accountCount}</td>
            <td className="py-2 text-right">{formatKRW(r.totalReserve)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 4: SessionBadge admin 링크**

Modify `src/features/auth/components/SessionBadge.tsx` — 상단 `import Link from "next/link";` 추가. 반환부 `<div>` 안, `<span>` 앞에 삽입:
```tsx
      {session?.role === "admin" && (
        <Link href="/admin" className="underline hover:no-underline">
          관리자
        </Link>
      )}
```

- [ ] **Step 5: 타입·린트·빌드**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: PASS. 빌드 요약에 `/admin` 등장.

- [ ] **Step 6: Commit**

```bash
git add src/features/pension/admin.ts src/features/pension/index.ts "src/app/(dashboard)/admin/page.tsx" src/features/auth/components/SessionBadge.tsx
git commit -m "$(cat <<'EOF'
feat: add admin-only overview route, query, and nav link

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: 전체 검증 — 단위/타입/린트/빌드 + 런타임 스모크

**Files:** (검증 전용 — 코드 변경 없음)

> RBAC·격리의 완전한 UI 확인은 다중 사용자 로그인이 필요해 사용자 수동 브라우저 스모크로. 여기선 자동 게이트 + 비로그인 proxy 보호를 확인.

- [ ] **Step 1: 전체 단위 테스트**

Run: `pnpm test`
Expected: PASS. 기존 42 + 신규(session-policy 3 + jwt role 2 = 5) = **47 통과**(실제 수는 출력 확인).

- [ ] **Step 2: 타입·린트·빌드**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: 모두 PASS. 라우트 요약에 `/admin` 등장, `/`·`/accounts/[accountId]`·`/settings` ◐ PPR.

- [ ] **Step 3: 런타임 proxy 보호 스모크**

`.env.local` `SESSION_SECRET` 설정 상태에서 `PORT=3100 pnpm start`. 비로그인:
- `curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3100/admin` → 307 `/login`.
- `curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3100/settings` → 307 `/login`.
Expected: 미인증은 전부 `/login`.

- [ ] **Step 4: 결과 기록**

자동 게이트 + proxy 보호 결과를 정직하게 기록. 다중 사용자 로그인(이영희=본인 계좌만, 관리자=`/admin`·member 차단, sliding 갱신)은 **사용자 수동 브라우저 스모크** 항목으로 명시.

> 검증 전용 — 커밋 없음.

---

## Task 8: 학습 문서 11 + 목차 + ROADMAP

**Files:**
- Create: `docs/learning/11-authz-rls-rbac-session.html`
- Modify: `docs/learning/index.html`
- Modify: `docs/ROADMAP.md`

- [ ] **Step 1: 학습 문서 11**

Create `docs/learning/11-authz-rls-rbac-session.html` — `docs/learning/10-server-actions-forms.html` 와 동일 스타일/CSS(`assets/style.css`). 포함:
- **RLS 정직성**: 실제는 DB `auth.uid()` RLS 로 격리하나 A안은 불가 → **서버 쿼리 `session.sub` 명시 필터**로 동등 효과. `getAccounts(subscriberId)` 대조 + 한계.
- **per-subscriber 캐시 키**: `use cache` 함수에 `subscriberId` 인자 → 캐시 키 사용자별 분리(세션은 캐시 밖에서). `cacheTag('accounts', \`accounts-${id}\`)`. 06(캐싱) 연결.
- **RBAC**: role 을 세션에 싣고 proxy `/admin` 게이트 + 페이지/쿼리 재확인(방어 심도). 다중 사용자 IdP 로 관찰.
- **sliding 세션**: proxy 가 만료 임박 시 재서명·쿠키 갱신. `shouldRefreshSession` 순수 판정. 다이어그램.
- 08(로그인)·10(서버액션) 링크.

- [ ] **Step 2: 목차 11 추가**

Modify `docs/learning/index.html` — `10` 뒤에 `11-authz-rls-rbac-session.html`(제목 "인가 — 본인 계좌·RBAC·세션 갱신") 동일 마크업, 완료 표기.

- [ ] **Step 3: ROADMAP — Phase 4 종료**

Modify `docs/ROADMAP.md`:
- Phase 4 체크리스트 `RBAC`·`RLS 본인 계좌만`·세션갱신 항목을 `[x]`(슬라이스 3).
- "✅ 인증 슬라이스 3 (RBAC·본인계좌·세션갱신) 완료" 요약 블록(슬라이스 2 형식): 구현 파일, 다중 사용자 IdP(3인), per-subscriber 캐시, proxy role 게이트+sliding, 테스트 수(출력 확인값), 학습문서 11. **정직성**: 자동 게이트 + 비로그인 proxy 보호 통과; 다중 사용자 로그인 격리·RBAC·sliding UI E2E 는 사용자 수동 브라우저 스모크 필요. Phase 4 종료.
- "진행 현황": 완료 += Phase 4 종료(슬라이스 1·2·3); 현재 위치 = Phase 5.

- [ ] **Step 4: 검증**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add docs/learning/11-authz-rls-rbac-session.html docs/learning/index.html docs/ROADMAP.md
git commit -m "$(cat <<'EOF'
docs: add learning doc 11 and close out Phase 4 in roadmap

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Self-Review (작성자 체크 완료)

- **Spec coverage**: §3 role 컬럼·시드·다중IdP·SessionClaims = Task1/2/4. §4 본인계좌+캐시(getAccounts(subscriberId)·getSubscriberById·getAccountById 소유권) = Task5. §5 RBAC(/admin·proxy 게이트·nav) = Task3/6. §6 sliding(shouldRefreshSession·proxy 재서명) = Task2/3. §8 테스트 = Task2. §9 학습문서11 = Task8.
- **Placeholder scan**: 모든 코드 스텝 실제 코드. 시드 SQL·proxy·쿼리·admin 전체 제시.
- **Type consistency**: `SessionClaims.role`(Task2) ↔ getSubscriberByCi(Task2) ↔ callback(Task2) ↔ proxy(Task3) ↔ 소유권/링크(Task5/6) 일치. `getAccounts(subscriberId,type?)`·`getSubscriberById`(Task5) ↔ 호출부(Task5 동일) 일치. `MOCK_CI_LEE/ADMIN`(Task2 constants) ↔ store(Task4) ↔ seed 리터럴(Task1) 정규 일치. `shouldRefreshSession`(Task2) ↔ proxy(Task3). `MOCK_IDP_USERS`(Task4) ↔ approve/authorize(Task4).
- **Green 보장**: role 의 타입·jwt·DB·callback·배럴을 Task2 한 커밋에 묶어 중간 broken-build 창 제거(advisor 지적 반영). 다른 시그니처 변경(getAccounts·MOCK_IDP_USERS)은 각자 호출부와 같은 태스크.
- **결정 근거**: 본인계좌=서버 필터(spec§6). 관리자=service_role(spec§5). 캐시=subscriberId 인자(Phase2 노트). role 누락 토큰 무효. getAccountById 소유권은 페이지(캐시에 세션 미포함). 시드=공유 DB 쓰기 → 차단 시 에스컬레이트(Task1 노트).
