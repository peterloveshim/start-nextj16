import { SignJWT, jwtVerify } from "jose";

import type { SessionClaims } from "./types";

// 순수 JWT 서명/검증 (HS256). server-only 아님 → Vitest 로 단위 테스트 가능.
// 시크릿은 호출자가 Uint8Array 로 주입한다(여기서 env 를 읽지 않는다).
export async function signSessionToken(
  claims: SessionClaims,
  secret: Uint8Array,
  expiresIn: string = "1h",
): Promise<string> {
  return new SignJWT({
    sub: claims.sub,
    ci: claims.ci,
    name: claims.name,
    role: claims.role,
  })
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
  } catch {
    // 서명 불일치·만료·형식 오류 → 무효 세션
    return undefined;
  }
}

// sliding 세션: 만료까지 thresholdSec 이내(이미 만료 제외)면 재발급 대상.
export function shouldRefreshSession(
  expSec: number,
  nowSec: number,
  thresholdSec: number,
): boolean {
  const remaining = expSec - nowSec;
  return remaining > 0 && remaining <= thresholdSec;
}
