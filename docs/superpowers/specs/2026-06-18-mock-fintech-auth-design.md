# Mock 금융권 인증 — 설계 문서 (학습용 수직 슬라이스)

> 상태: 승인됨 (2026-06-18) · 다음 단계: 구현 계획(writing-plans)
> 배경 지식: [`docs/learning/07-korean-fintech-auth.html`](../../learning/07-korean-fintech-auth.html)
> 구조 규칙: [`docs/ARCHITECTURE.md`](../../ARCHITECTURE.md) (Feature-First, 단방향 의존)

## 1. 목적과 제약

- **목적**: 금융권 프로젝트 투입 전, 한국 금융권 웹 인증의 **플로 메커니즘을 직접 구현하며 학습**한다.
- **제약**:
  - 프로세스는 **로컬에서만** 운영한다.
  - 외부 인프라(PASS·금융결제원·통신사 등)와 데이터는 **가상(mock)** 으로 구현한다. 실연동 없음.
  - 학습 목적이므로 "모든 단계가 눈에 보이는" 구조를 우선한다(마법 최소화).

## 2. 범위

### 포함 (이번 슬라이스)
- **슬라이스 1 — 외부 간편인증 위임**: OAuth2/OIDC 리다이렉트 플로를 RP·IdP **양쪽 다 직접 구현**.
- **슬라이스 2 — 본인확인 + 비대면 실명확인**: 휴대폰 본인확인 mock → CI/DI 발급 → 4중 2 비대면 실명확인.

### 제외 (후속 슬라이스 — 문서에 "예정"으로만 표기)
- FIDO/WebAuthn 패스키
- 거래/세션 보안(2채널·OTP·FDS)
- 로그인 전 보안환경 리다이렉트(노플러그인 보안 프로그램 설치 페이지 재현)
- RLS를 `auth.uid()` 로 강제(아래 6장 참고 — 서버측 필터로 시뮬레이션)

## 3. 기반 아키텍처 결정 (A안 채택)

**A안 — 자체 Mock IdP + 앱 발급 세션.** RP와 IdP를 양쪽 다 구현하고, 인증 성공 후 우리 앱이 자체 JWT 세션을 발급한다.

- 채택 이유: 학습 목적상 위임 플로의 모든 단계(authorize→code→token→userinfo→session)가 드러나야 하며, 완전 로컬·가상이 가능하고, Supabase Auth의 세션 모델과 충돌하지 않는다.
- 트레이드오프: 세션/JWT를 직접 다루고, RLS를 `auth.uid()` 로 강제하지 못한다(6장에서 처리).

> 검토했으나 기각: **B안**(Supabase Auth 세션 백엔드 — Mock→Supabase 연결이 까다롭고 플로 메커니즘을 가림), **C안**(하이브리드 — 두 세션 모델 공존으로 구조 복잡).

## 4. 액터 (모두 로컬 단일 Next 프로세스, 개념상 분리)

| 액터 | 역할 | 위치 |
|---|---|---|
| **RP (우리 서비스)** | 퇴직연금 대시보드. 로그인 개시·콜백·세션 발급·보호 | `features/auth` + `app/(auth)` + `proxy.ts` |
| **Mock 간편인증 IdP** | PASS·금결원 흉내. authorize/approve/token/userinfo | `features/mock-idp` + `app/idp/*` |
| **Mock 본인확인기관** | 휴대폰 본인확인 → CI/DI 발급(가상) | `features/auth/identity.ts` (+ `features/mock-idp/ci.ts`) |

"외부"는 같은 프로세스지만 **브라우저 리다이렉트 + 서버-서버 fetch** 로 실제 경계처럼 다룬다.

## 5. 폴더 구조 (Feature-First)

```
src/features/auth/
  session.ts       # JWT 발급/검증(jose) + 쿠키 헬퍼 (server-only)
  oidc-client.ts   # RP측 OIDC: authorize URL 생성, code 교환, userinfo 조회 (server-only)
  identity.ts      # 본인확인 / CI·DI 검증 (mock)
  verification.ts  # 비대면 실명확인 4중 2 순수 검증 로직 (단위 테스트 1순위)
  actions.ts       # login / logout / signup Server Actions ("use server")
  schema.ts        # Zod 입력 스키마
  types.ts
  components/       # LoginButtons, ConsentScreen 등 (Server 우선, 필요 시 "use client")
  index.ts          # 공개 API 배럴
src/features/mock-idp/
  store.ts          # 인가코드·access/id 토큰·mock IdP 사용자 (in-memory 가상 스토어)
  idp.ts            # authorize / token / userinfo 처리 로직
  ci.ts             # CI/DI 생성 (단방향 해시 시뮬)
  index.ts
src/app/(auth)/
  login/page.tsx               # 로그인 — 제공자(가상) 선택
  signup/page.tsx              # 가입 + 본인확인 + 비대면 실명확인
src/app/auth/callback/route.ts # OIDC 콜백 (Route Handler)
src/app/idp/
  authorize/page.tsx           # IdP 승인 화면(앱 푸시 승인 시뮬)
  approve/route.ts             # 승인 처리 → 인가코드 발급 → RP 콜백 리다이렉트
  token/route.ts               # code → token 교환
  userinfo/route.ts            # 신원(CI) 반환
src/proxy.ts                   # 세션 검증·보호 (Next 16 proxy, nodejs 런타임)
```

- `app/`은 라우팅·조립만. 비즈니스 로직은 `features/`.
- 외부는 feature 배럴(`@/features/auth`, `@/features/mock-idp`)로만 import.
- 서버 전용 모듈(`session.ts`·`oidc-client.ts`·`identity.ts`)은 상단에 `import "server-only";`.

## 6. 데이터 모델 (가상 우선)

- **IdP 내부 데이터**(인가코드, access/id 토큰, mock IdP 사용자) → **in-memory 스토어**(`Map`). 프로세스 재시작 시 리셋. "외부기관 내부라 가상" 원칙.
- **RP 세션** → 우리 앱이 발급하는 **JWT(httpOnly 쿠키)**. 클레임: `sub`(= `subscribers.id`), `ci`, `name`, `exp`.
- **Supabase 연결**(기존 데이터와 접합):
  - `subscribers` 테이블에 `ci text` 컬럼 추가(고유). 마이그레이션으로 적용.
  - 기존 `김퇴직` subscriber에 mock CI 값을 시드.
  - 로그인 시 IdP가 준 `CI → subscriber` 매핑으로 세션 `sub` 확정.

### RLS 정직성 (핵심 한계)
A안은 Supabase Auth를 쓰지 않으므로 `auth.uid()` 기반 RLS가 적용되지 않는다.
- RLS는 **방어선으로 유지**한다(현 Phase 2 임시 정책 `phase2_temp_read_*`).
- "본인 계좌만" 격리는 **서버 쿼리에서 세션의 `subscriber_id` 로 명시 필터**하여 달성한다.
- 학습 문서에 명시: *"실제 금융권은 DB 레벨 auth 컨텍스트(RLS)로 강제하지만, 학습용 A안에선 서버 계층에서 동등 효과를 시뮬레이션한다."*
- 고급 대안(Supabase JWT secret로 서명한 토큰으로 RLS `auth.uid()` 구동)은 **후속 스트레치**로만 언급, 이번 범위 제외.

## 7. 핵심 플로

### 플로 A — 가입 / 본인확인 / 비대면 실명확인 (슬라이스 2)
1. `/signup`에서 기본 정보 입력(이름, 휴대폰).
2. **휴대폰 본인확인 mock**: 인증번호 발급(시뮬) → 입력 검증 → 통과.
3. **CI/DI 발급**: 본인확인 통과 시 `ci.ts`가 단방향 해시 기반 CI(서비스 간 동일인 연계용)와 DI(서비스 내 중복가입 확인용)를 생성.
4. **비대면 실명확인**: ① 신분증 사본 업로드(시뮬) ② 영상통화(시뮬) ③ 기존계좌 소액이체(시뮬) ④ 접근매체 확인(시뮬) — 이 중 **최소 2개** 충족해야 통과(`verification.ts` 순수 로직).
5. 통과 → `subscribers` 레코드에 CI 연결. 가입 완료.

### 플로 B — 간편인증 로그인 (슬라이스 1, OAuth2/OIDC)
1. `/login`에서 가상 제공자 선택.
2. RP가 `state`·`nonce`·`redirect_uri` 포함 authorize URL 생성 → 브라우저를 `/idp/authorize` 로 리다이렉트.
3. IdP 화면에서 **앱 푸시 승인**(생체/PIN 시뮬) → `/idp/approve`.
4. 승인 → IdP가 **인가코드** 발급 → `/auth/callback?code=&state=` 로 리다이렉트.
5. 콜백(서버): `state` 검증(CSRF 방어) → `/idp/token` 에 code 교환(서버-서버 fetch) → access token + id token.
6. `/idp/userinfo`(또는 id token 디코드)로 **CI 수신** → `CI → subscriber` 조회.
7. RP가 **JWT 세션 쿠키** 발급(httpOnly) → 대시보드로 리다이렉트.

### 플로 C — 보호 / 로그아웃
- `proxy.ts`: 보호 라우트 접근 시 세션 검증. 미인증 → `/login`. 만료 임박 시 갱신 또는 로그아웃.
- 로그아웃: 세션 쿠키 삭제.

## 8. 기술 / 의존성

- `jose` — JWT 서명·검증(RP 세션 + IdP id token). HS256 + 로컬 시크릿.
- `zod` — 입력 검증(로그인·가입·본인확인).
- 환경변수(`.env.local`): `SESSION_SECRET`, `MOCK_IDP_SECRET` (커밋 금지, `.env.local.example`에 키만 추가).
- **AGENTS.md 준수**: 코딩 전 `node_modules/next/dist/docs`에서 다음을 먼저 검증한다.
  - `proxy.ts` 컨벤션(파일명·함수명 `proxy`·**nodejs 런타임 고정**).
  - Route Handler 시그니처, async `cookies()`/`headers()`.

## 9. 에러 처리

- 모든 사용자 입력은 **서버측 Zod 검증**. 에러 메시지는 **한국어**.
- 통일 응답 형식: 성공 `{ data, message? }`, 에러 `{ error, code? }`.
- OIDC: `state` 불일치 → 거부(CSRF). 인가코드 만료/재사용 → 거부.
- 비대면 실명확인 2개 미만 → 차단 + 안내 메시지.
- 세션 만료/위변조 → `/login` 리다이렉트.

## 10. 테스트 (Vitest 우선)

단위 테스트 1순위(순수 로직):
- JWT 발급↔검증 왕복(만료·위변조 케이스).
- CI/DI 생성(동일 입력 → 동일 CI, 서비스별 DI 상이).
- **비대면 실명확인 4중 2 검증**(0·1개 차단, 2개+ 통과).
- OIDC `state`/`nonce`/인가코드 검증.

E2E(Playwright)는 로그인 happy-path 1개 — **후속**으로 미룬다(이번 범위 외).

## 11. 마무리 산출물

- 구현 후 학습 문서 `docs/learning/08-mock-fintech-auth.html` 작성: 문서 07의 개념 ↔ 실제 구현 대조, 플로 다이어그램.
- `docs/learning/index.html` 목차에 08 추가.
- `docs/ROADMAP.md`: 이 슬라이스를 Phase 4 학습 강화판으로 연결·갱신.

## 12. 범위 경계 (YAGNI)

- 실제 SMS·생체·OIDC discovery 문서 없음(엔드포인트 하드코딩).
- 비대면 실명확인 방식은 시뮬 UI 토글이지 실제 검증 아님.
- RLS `auth.uid()` 강제, FIDO, 2채널/OTP/FDS, 로그인 전 보안환경 = 후속 슬라이스.
