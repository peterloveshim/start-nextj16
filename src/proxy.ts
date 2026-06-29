import { NextResponse } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/features/auth";

import type { NextRequest } from "next/server";

// 보호 라우트 1차 방어선: 세션 JWT 검증. 무효 시 /login 으로.
// proxy 는 nodejs 런타임(Next 16 기본). 공유 가변 상태에 의존하지 않는다(검증만).
// ⚠️ proxy 만 신뢰하지 말 것 — Server Action/조회에서도 세션을 재확인한다(spec 6장).
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = new TextEncoder().encode(process.env.SESSION_SECRET!);
  const claims = token ? await verifySessionToken(token, secret) : undefined;

  if (!claims) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

// route group (dashboard) 의 실제 경로 '/', '/accounts/*', '/settings' 보호.
export const config = {
  matcher: ["/", "/accounts/:path*", "/settings"],
};
