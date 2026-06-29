import "server-only";

import { jwtVerify } from "jose";
import { cookies } from "next/headers";

import { OIDC_CONFIG, OIDC_TX_COOKIE } from "./constants";
import { buildAuthorizeUrl, generateNonce, generateState } from "./oidc";

function idpSecret(): Uint8Array {
  return new TextEncoder().encode(process.env.MOCK_IDP_SECRET!);
}

// 로그인 개시: state/nonce 생성 → 단기 httpOnly 쿠키 저장 → authorize 경로 반환.
export async function startLogin(provider: string): Promise<string> {
  const state = generateState();
  const nonce = generateNonce();
  const cookieStore = await cookies();
  cookieStore.set(OIDC_TX_COOKIE, JSON.stringify({ state, nonce }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });
  return buildAuthorizeUrl({
    clientId: OIDC_CONFIG.clientId,
    redirectUri: OIDC_CONFIG.redirectUri,
    state,
    nonce,
    provider,
  });
}

// 콜백 처리: state(CSRF) 검증 → 토큰 교환 → id_token nonce 검증 → userinfo 로 CI 획득.
export async function completeLogin(
  code: string,
  state: string,
): Promise<{ ci: string } | undefined> {
  const cookieStore = await cookies();
  const tx = cookieStore.get(OIDC_TX_COOKIE)?.value;
  cookieStore.delete(OIDC_TX_COOKIE);
  if (!tx) return undefined;

  // 클라이언트가 oidc_tx 쿠키를 조작할 수 있으므로 파싱 실패 시 안전하게 종료.
  let parsed: { state: string; nonce: string };
  try {
    parsed = JSON.parse(tx) as { state: string; nonce: string };
  } catch {
    return undefined;
  }
  const { state: expectedState, nonce } = parsed;
  if (state !== expectedState) return undefined; // CSRF 방어

  // code → token (서버-서버). client_id/redirect_uri 도 전달해 코드 인젝션 방어.
  const tokenRes = await fetch(`${OIDC_CONFIG.baseUrl}/idp/token`, {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: OIDC_CONFIG.clientId,
      redirect_uri: OIDC_CONFIG.redirectUri,
    }),
  });
  if (!tokenRes.ok) return undefined;
  const { access_token, id_token } = (await tokenRes.json()) as {
    access_token: string;
    id_token: string;
  };

  // id_token 서명 + nonce 검증
  try {
    const { payload } = await jwtVerify(id_token, idpSecret());
    if (payload.nonce !== nonce) return undefined;
  } catch {
    return undefined;
  }

  // userinfo 로 CI
  const uiRes = await fetch(`${OIDC_CONFIG.baseUrl}/idp/userinfo`, {
    headers: { authorization: `Bearer ${access_token}` },
  });
  if (!uiRes.ok) return undefined;
  const { data } = (await uiRes.json()) as { data: { ci: string } };
  return { ci: data.ci };
}
