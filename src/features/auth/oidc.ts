// 순수 OIDC 파라미터 로직 (server-only 아님). RP 가 authorize 리다이렉트를 만들 때 사용.
export function generateState(): string {
  return crypto.randomUUID();
}

export function generateNonce(): string {
  return crypto.randomUUID();
}

type AuthorizeParams = {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  provider: string;
  scope?: string;
};

export function buildAuthorizeUrl(params: AuthorizeParams): string {
  const search = new URLSearchParams({
    response_type: "code",
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    scope: params.scope ?? "openid",
    state: params.state,
    nonce: params.nonce,
    provider: params.provider,
  });
  return `/idp/authorize?${search.toString()}`;
}
