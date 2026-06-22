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
