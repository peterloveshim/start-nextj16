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

// 가입 1→2단계 상태 전달용 단기 httpOnly 쿠키.
export const SIGNUP_TX_COOKIE = "signup_tx";

// 본인확인기관 가상 '국가 연계키'(CI 생성용). 실제 시크릿 아님 — 로컬·가상이라 커밋 가능.
export const MOCK_CI_NATIONAL_KEY = "MOCK-NATIONAL-CI-KEY-2026";
// 우리 서비스 식별 코드(서비스별 DI 분기).
export const RP_SERVICE_CODE = "retirement-dashboard";

// 슬라이스 3 다중 사용자 CI(시드 값과 일치).
export const MOCK_CI_LEE = "MOCK-CI-LEEYOUNGHEE-0002";
export const MOCK_CI_ADMIN = "MOCK-CI-ADMIN-0003";

// sliding 세션: 만료까지 이 시간(초) 이내면 proxy 가 토큰을 재발급한다.
export const SESSION_REFRESH_THRESHOLD_SEC = 15 * 60;
