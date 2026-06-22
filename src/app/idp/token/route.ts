import { exchangeCodeForTokens } from "@/features/mock-idp";

import type { NextRequest } from "next/server";

// 서버-서버 토큰 교환 엔드포인트.
export async function POST(request: NextRequest): Promise<Response> {
  const form = await request.formData();
  const code = String(form.get("code") ?? "");
  if (!code) {
    return Response.json({ error: "code 가 필요합니다." }, { status: 400 });
  }

  const tokens = await exchangeCodeForTokens(code);
  if (!tokens) {
    return Response.json(
      { error: "유효하지 않거나 만료된 인가코드입니다." },
      { status: 400 },
    );
  }
  return Response.json(tokens);
}
