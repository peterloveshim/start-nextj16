# Mock 금융권 인증 — 슬라이스 3 설계 문서 (RBAC · 본인 계좌만 조회 · 세션 갱신)

> 상태: 승인됨 (2026-06-29) · 다음 단계: 구현 계획(writing-plans)
> 기반 설계: [`2026-06-18-mock-fintech-auth-design.md`](./2026-06-18-mock-fintech-auth-design.md) §2 제외·§6 RLS 정직성
> 구조 규칙: [`docs/ARCHITECTURE.md`](../../ARCHITECTURE.md) (Feature-First, 단방향 의존)

## 1. 목적과 원칙

- **목적**: A안(자체 Mock IdP + 앱 JWT 세션) 환경에서 **인가(authorization) 경계를 완성**한다. Phase 4 인증 슬라이스의 마지막 조각.
- **학습 최우선 · 가시성**: 보안 경계가 *눈에 보이도록* 다중 사용자로 로그인해 **본인 계좌 격리 · 역할별 권한 · 세션 연장**을 직접 관찰한다(spec §1 "모든 단계가 눈에 보이는" 원칙).
- **RLS 정직성**(기반 설계 §6): A안은 `auth.uid()` RLS를 못 쓰므로 "본인 계좌만"은 **서버 쿼리에서 세션의 `subscriber_id` 로 명시 필터**해 동등 효과를 시뮬레이션한다. 실제 `auth.uid()` RLS·Supabase JWT 연동은 스트레치(범위 외).

## 2. 범위

### 포함 (이번 슬라이스)
- **본인 계좌만 조회** + per-subscriber 캐시 재설계(Next 16 캐시 키).
- **RBAC(최소)**: `member`/`admin` 역할, 관리자 전용 `/admin` 조회 라우트, proxy 역할 게이트.
- **세션 갱신**: proxy sliding 세션(만료 임박 시 토큰 재발급).
- **Mock IdP 다중 사용자**: 격리·권한을 실제 로그인으로 증명하기 위해 사용자 3명으로 확장.

### 제외 (스트레치/후속)
- 실제 `auth.uid()` RLS 강제, Supabase JWT secret 연동.
- 관리자 *편집* 권한(조회만), 계좌 추가/삭제, 운용상품 추가/삭제.
- FIDO/2채널/OTP/FDS, 로그인 전 보안환경.

## 3. 데이터 모델 변경

- **`subscribers.role`**: `text not null default 'member'` + check (`'member'|'admin'`). 마이그레이션 적용 후 `supabase gen types` 로 타입 재생성.
- **시드(3명)** — 격리/권한 증명용:
  - **김퇴직**(member): 기존 CI `MOCK-CI-KIMTOIJIK-0001`·기존 DC/IRP/DB 계좌 유지. role=`member`.
  - **이영희**(member): 신규 CI `MOCK-CI-LEEYOUNGHEE-0002`. 본인 DC·IRP 계좌 + holdings 시드(김퇴직과 다른 값). role=`member`. ← **본인 계좌 격리 증명**.
  - **관리자**(admin): 신규 CI `MOCK-CI-ADMIN-0003`. 계좌 없음. role=`admin`. ← **RBAC 증명**.
- **Mock IdP 다중 사용자**: `MOCK_IDP_USER`(단수) → `MOCK_IDP_USERS`(배열, 위 3명: id·ci·name). authorize 화면에 사용자 **선택(라디오)** 추가 → approve가 선택 사용자의 CI 발급. 각 CI는 시드된 subscriber 로 매핑.
- **`SessionClaims`** 확장: `role: "member" | "admin"` 추가. `jwt.ts`(서명/검증 시 role 포함·검증), `session.ts`(createSession 인자), `oidc-client`/`auth/callback`(getSubscriberByCi 가 role 반환 → 세션에 실음), `proxy.ts`(role 검사) 연동.

## 4. 본인 계좌만 조회 (캐시 재설계 — Next 16 핵심)

기반 설계 §6 + Phase 2 캐시 노트("본인-계좌 조회는 식별자를 인자로 캐시 키에 넣을 것") 준수.

- **`getAccounts()` → `getAccounts(subscriberId: string)`**: `.eq('subscriber_id', subscriberId)` 추가 + `cacheTag('accounts', \`accounts-${subscriberId}\`)`. 인자가 캐시 키에 포함되어 사용자별 캐시 분리.
- **`getSubscriber()` → `getSubscriberById(subscriberId: string)`**: 동일 패턴, `cacheTag('subscriber', \`subscriber-${subscriberId}\`)`.
- **호출부**: 대시보드(`/`)·`/settings` 는 세션을 캐시 밖에서 읽고 `session.sub` 를 인자로 전달. (세션/쿠키를 `use cache` 안에서 호출 금지 — 캐시 가능 클라이언트 유지.)
- **`getAccountById(accountId)`**: per-id 캐시 유지(공유). **소유권 검사는 페이지(동적)에서**: `account.subscriberId === session.sub` 도 아니고 `session.role === 'admin'` 도 아니면 `notFound()`. 세션을 캐시 키에 넣지 않는다.
- **무효화 일관**: Phase 3 `updateHoldingWeightsAction` 의 `updateTag('accounts')` 는 광역 'accounts' 태그를 무효화하므로 per-subscriber 캐시도 함께 무효화된다(태그를 둘 다 달았으므로). 추가로 `updateSubscriberAction` 의 `updateTag('subscriber')` 도 동일.

## 5. RBAC (최소)

- **`(dashboard)/admin/page.tsx`**(신규): 관리자 전용. 전체 가입자 + 계좌 요약을 **service 클라이언트(server-only, RLS 우회)** 로 조회한다(관리자 작업 = service_role, CLAUDE.md). 캐시하지 않음(세션 역할에 의존하는 인가 경계). 조회 함수는 `features/pension`(server-only)에 두고 `app/admin` 은 조립만.
- **proxy 역할 게이트**: 세션 검증 후, `request.nextUrl.pathname` 가 `/admin` 으로 시작하면 `claims.role === 'admin'` 아니면 `/` 로 리다이렉트. `config.matcher` 에 `/admin` 추가.
- **UI**: 대시보드 헤더 nav 에 `session.role === 'admin'` 일 때만 "관리자" 링크 노출(SessionBadge 옆, 세션 기반).
- **방어 심도**: proxy 게이트 + admin 페이지/쿼리에서도 `getSession()` role 재확인(proxy 만 믿지 않음).

## 6. 세션 갱신 (sliding — Next 16 proxy 학습)

- proxy 가 세션을 검증한 뒤, **만료까지 임계값(`SESSION_REFRESH_THRESHOLD_SEC`, 예: 15분) 이내면 동일 클레임으로 토큰을 재서명**하고 `NextResponse` 에 세션 쿠키를 재설정한다 → 활동 중이면 세션이 미끄러져 연장(sliding window).
- 순수 헬퍼 **`shouldRefreshSession(expSec: number, nowSec: number, thresholdSec: number): boolean`** 로 판정 로직 분리(TDD 1순위). proxy 는 이 헬퍼 + 재서명만 담당.
- 재서명은 기존 `signSessionToken`(jose) 재사용. 만료가 이미 지난 경우는 갱신이 아니라 `/login`(기존 미인증 분기).

## 7. 에러 처리

- 미인증/무효 세션 → `/login`(기존). admin 전용 경로에 member 접근 → `/`. 타인 계좌 직접 URL 접근 → `notFound()`.
- 사용자 메시지 한국어. 인가 실패는 조용한 리다이렉트(정보 노출 최소화).

## 8. 테스트 (Vitest 우선)

순수 로직 1순위:
- **`shouldRefreshSession`**: 임계값 밖(false) / 임계값 이내(true) / 이미 만료(경계) 케이스.
- **`SessionClaims` role 왕복**: `jwt.test.ts` 확장 — role 포함 서명↔검증, role 누락/오타 토큰은 무효.
캐시 분리·RBAC 게이트·소유권 차단은 typecheck + 런타임(다중 사용자 로그인) 확인. 다중 사용자 로그인 UI E2E 는 사용자 수동 브라우저 스모크(브라우저 익스텐션 의존).

## 9. 마무리 산출물

- 학습 문서 `docs/learning/11-authz-rls-rbac-session.html`: ① RLS 정직성(서버 `subscriber_id` 필터 vs `auth.uid()`) ② per-subscriber 캐시 키(인자→캐시 분리) ③ RBAC proxy 역할 게이트 ④ sliding 세션. 08·10 과 연결.
- `docs/learning/index.html` 목차 11 추가.
- `docs/ROADMAP.md` Phase 4 RBAC·"본인 계좌만"·세션갱신 체크 완료 + 슬라이스 3 요약 블록. Phase 4 종료.

## 10. 범위 경계 (YAGNI)

- 관리자 화면은 읽기 전용 요약. 사용자 간 데이터 이동/이관 없음.
- 세션 갱신은 sliding 재발급만(리프레시 토큰·회전 없음).
- 다중 사용자는 mock 3명 고정(동적 가입자 생성은 슬라이스 2 `/signup` 으로 별개).
