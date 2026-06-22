import { issueCode, MOCK_IDP_USER } from "@/features/mock-idp";

import type { NextRequest } from "next/server";

// 사용자가 IdP 승인 → 인가코드 발급 → RP redirect_uri 로 303(POST→GET).
export async function POST(request: NextRequest): Promise<Response> {
  const form = await request.formData();
  const clientId = String(form.get("client_id") ?? "");
  const redirectUri = String(form.get("redirect_uri") ?? "");
  const state = String(form.get("state") ?? "");
  const nonce = String(form.get("nonce") ?? "");

  if (!clientId || !redirectUri || !state || !nonce) {
    return Response.json(
      { error: "필수 인증 파라미터가 누락되었습니다." },
      { status: 400 },
    );
  }

  // 가상 단일 사용자의 CI 로 코드 발급
  const code = issueCode({
    ci: MOCK_IDP_USER.ci,
    nonce,
    clientId,
    redirectUri,
  });

  const callback = new URL(redirectUri);
  callback.searchParams.set("code", code);
  callback.searchParams.set("state", state);
  return Response.redirect(callback, 303);
}
