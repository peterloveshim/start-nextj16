import "server-only";

import { SignJWT } from "jose";

import { consumeCode, getCiByAccessToken, putAccessToken } from "./store";

// Mock IdP의 token/userinfo 처리. id_token은 MOCK_IDP_SECRET으로 서명한다.
function idpSecret(): Uint8Array {
  return new TextEncoder().encode(process.env.MOCK_IDP_SECRET!);
}

// 인가코드 → 토큰 교환. 코드가 유효(미사용·미만료)하면 access/id 토큰 발급.
// clientId/redirectUri 검증은 OIDC 코드 인젝션 공격 방어용 바인딩 체크.
export async function exchangeCodeForTokens(
  code: string,
  clientId: string,
  redirectUri: string,
): Promise<
  { access_token: string; id_token: string; token_type: "Bearer" } | undefined
> {
  const rec = consumeCode(code);
  if (!rec) return undefined;
  // 코드 발급 시 묶인 client_id/redirect_uri 와 일치해야 함(코드 인젝션 방지).
  // consumeCode 는 이미 소비됐으므로 불일치 시 코드를 단일사용 소진 후 거절.
  if (rec.clientId !== clientId || rec.redirectUri !== redirectUri) return undefined;

  const idToken = await new SignJWT({ ci: rec.ci, nonce: rec.nonce })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("idp-user-001")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(idpSecret());

  const accessToken = putAccessToken(rec.ci);
  return { access_token: accessToken, id_token: idToken, token_type: "Bearer" };
}

// access token으로 신원(CI) 반환.
export function getUserinfo(accessToken: string): { ci: string } | undefined {
  const ci = getCiByAccessToken(accessToken);
  if (!ci) return undefined;
  return { ci };
}
