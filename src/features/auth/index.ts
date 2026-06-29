// auth 공개 API. 외부(app·proxy)는 이 배럴로만 import.
export { getSession, createSession, clearSession } from "./session";
export { getSubscriberByCi } from "./queries";
export { completeLogin } from "./oidc-client";
export {
  loginAction,
  logoutAction,
  startSignupAction,
  completeSignupAction,
} from "./actions";
export { verifySessionToken, signSessionToken, shouldRefreshSession } from "./jwt";
export { SESSION_COOKIE, SESSION_REFRESH_THRESHOLD_SEC } from "./constants";
export type { SessionClaims } from "./types";
export {
  VERIFICATION_CHANNELS,
  countVerifiedChannels,
  isIdentityVerified,
} from "./verification";
export type { VerificationChannel } from "./verification";

// UI 컴포넌트
export { SessionBadge } from "./components/SessionBadge";
export { LoginButtons } from "./components/LoginButtons";
export { SignupFlow } from "./components/SignupFlow";
