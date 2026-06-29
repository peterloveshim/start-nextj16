// RP 세션 JWT 클레임.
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
