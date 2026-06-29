# 배포 체크리스트

> 퇴직연금 가입자 대시보드 (Next.js 16) — 배포 전 확인 사항 (학습 프로젝트)

---

## 1. 필수 환경변수

| 변수명 | 공개 여부 | 용도 | 예시 / 생성 방법 |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ 공개 (`NEXT_PUBLIC_`) | Supabase 프로젝트 URL | `https://<id>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ 공개 (RLS로 보호) | Supabase anon 키 | Dashboard → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | ⚠️ **서버 전용** | RLS 우회 (관리자 쓰기·조회) | Dashboard → API — **클라이언트 노출 절대 금지** |
| `SESSION_SECRET` | ⚠️ **서버 전용** | JWT 세션 서명 (HS256) | `openssl rand -base64 32` |
| `MOCK_IDP_SECRET` | ⚠️ **서버 전용** | Mock IdP 인가코드 서명 | `openssl rand -base64 32` |
| `APP_BASE_URL` | 서버 내부 | 서버→서버 fetch 베이스 URL | 기본: `http://localhost:3000` |

> `SESSION_SECRET`·`MOCK_IDP_SECRET` 은 로컬 개발 시 `.env.local`에 기입한다.
> 예시: `.env.local.example` 참조.

---

## 2. 빌드 / 검증 게이트

배포 전 **아래 명령이 모두 PASS** 해야 한다.

```bash
# 타입 검사 → 린트 → 단위 테스트 → 프로덕션 빌드
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

E2E 테스트 (로컬 시크릿 필요):

```bash
pnpm test:e2e
```

> E2E 는 `SESSION_SECRET`·`MOCK_IDP_SECRET`·`APP_BASE_URL` 등 실제 시크릿이 설정된 환경에서만 동작한다.

---

## 3. 보안 주의 — 배포 전 필독

### 3-1. RLS 임시 정책 (`phase2_temp_read_*`)

- Phase 2에서 임시로 추가한 정책 `phase2_temp_read_*` 는 **익명(`anon`) SELECT `using(true)`** 상태다.
- 이 상태로는 **모든 행이 외부에 노출**된다.
- **프로덕션 배포 전 반드시 `auth.uid()` 기반 정책으로 교체**해야 한다 (슬라이스 3 스트레치 범위 외).

```sql
-- ⚠️ 현재(학습용 임시): 누구나 읽기 가능
-- CREATE POLICY "phase2_temp_read_subscribers" ON subscribers FOR SELECT USING (true);

-- ✅ 프로덕션 전 교체 필요: 본인 행만 읽기
-- CREATE POLICY "own_row_only" ON subscribers FOR SELECT USING (auth.uid() = user_id);
```

### 3-2. `service_role` 키 관리

- `SUPABASE_SERVICE_ROLE_KEY` 는 **서버(Server Action / API Route)에서만** 사용한다.
- `NEXT_PUBLIC_` 접두사 금지. 클라이언트 번들에 포함되면 전체 DB가 노출된다.
- 이 프로젝트에서는 `src/lib/supabase/service.ts`의 `createServiceClient()`로만 접근한다.

### 3-3. role 클레임 재로그인 필요

- JWT 세션 클레임에 `role` 필드가 없으면 proxy가 **fail-closed** 로 처리한다 (`/admin` 접근 불가, 세션 갱신 차단).
- 슬라이스 1·2 시점에 발급된 세션은 `role` 클레임이 없으므로 **재로그인이 필요**하다.

### 3-4. Mock IdP / CI/DI / 실명확인은 전부 가상

- `src/features/mock-idp/` 와 `src/features/auth/identity.ts`·`verification.ts` 는 **학습용 가상 구현**이다.
- CI(연계정보)·DI(중복가입 확인 정보)·실명확인은 실제 금융결제원·이동통신사 연동이 아니다.
- **실서비스 전 실제 외부 연동으로 교체**가 필요하다.

---

## 4. 플랫폼 — Vercel (Next.js 16)

### 배포 절차 요약

1. Vercel 프로젝트 생성 후 **환경변수 등록** (위 표의 모든 항목).
2. `pnpm build` 로컬 PASS 확인.
3. Git push → Vercel 자동 빌드 트리거.
4. Vercel 빌드 로그에서 라우트별 렌더 모드(◐ PPR / ƒ Dynamic / ○ Static) 확인.

> Vercel 환경변수 등록: Project → Settings → Environment Variables.
> `NEXT_PUBLIC_*` 는 `Production`·`Preview`·`Development` 전 환경에 등록한다.
> `SUPABASE_SERVICE_ROLE_KEY`·`SESSION_SECRET`·`MOCK_IDP_SECRET` 은 `Production`·`Preview`만 — **Development는 `.env.local` 사용**.

### CI 파이프라인 (후속)

- GitHub Actions 로 게이트 자동화 예정: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- 현재 미구성 — Phase 5 후속 태스크.

---

## 5. 빠른 점검 체크리스트

```
[ ] .env.local (로컬) 또는 Vercel 환경변수(배포)에 모든 시크릿 등록됨
[ ] SUPABASE_SERVICE_ROLE_KEY 가 클라이언트 번들에 포함되지 않음
[ ] phase2_temp_read_* RLS 임시 정책 → auth.uid() 기반으로 교체됨 (프로덕션)
[ ] pnpm typecheck && pnpm lint && pnpm test && pnpm build 모두 PASS
[ ] pnpm test:e2e PASS (로컬 시크릿 환경)
[ ] Mock IdP / CI/DI / 실명확인 → 실연동으로 교체됨 (프로덕션)
[ ] 재로그인 안내 공지 또는 기존 세션 무효화 처리됨
```
