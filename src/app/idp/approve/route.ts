import { issueCode, MOCK_IDP_USERS } from "@/features/mock-idp";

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

  // 선택된 가상 사용자의 CI 로 코드 발급 (미선택 시 첫 번째 사용자로 폴백)
  const userId = String(form.get("user") ?? "");
  const user =
    MOCK_IDP_USERS.find((u) => u.id === userId) ?? MOCK_IDP_USERS[0];

  const code = issueCode({
    ci: user.ci,
    nonce,
    clientId,
    redirectUri,
  });

  const callback = new URL(redirectUri);
  callback.searchParams.set("code", code);
  callback.searchParams.set("state", state);
  return Response.redirect(callback, 303);
}
