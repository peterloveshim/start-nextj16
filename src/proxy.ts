import { decodeJwt } from "jose";
import { NextResponse } from "next/server";

import {
  SESSION_COOKIE,
  SESSION_REFRESH_THRESHOLD_SEC,
  shouldRefreshSession,
  signSessionToken,
  verifySessionToken,
} from "@/features/auth";

import type { NextRequest } from "next/server";

// 보호 라우트 1차 방어선: 세션 JWT 검증 + 역할 게이트 + sliding 갱신.
// proxy 는 nodejs 런타임(Next 16 기본). ⚠️ proxy 만 신뢰 금지 — 페이지/액션/쿼리에서도 재확인.
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = new TextEncoder().encode(process.env.SESSION_SECRET!);
  const claims = token ? await verifySessionToken(token, secret) : undefined;

  if (!claims) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // RBAC: /admin 은 관리자만. 일반 사용자는 대시보드로.
  if (request.nextUrl.pathname.startsWith("/admin") && claims.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const response = NextResponse.next();

  // sliding 세션: 만료 임박 시 동일 클레임으로 재서명해 쿠키 갱신.
  const decoded = token ? decodeJwt(token) : undefined;
  const exp = typeof decoded?.exp === "number" ? decoded.exp : undefined;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    exp !== undefined &&
    shouldRefreshSession(exp, nowSec, SESSION_REFRESH_THRESHOLD_SEC)
  ) {
    const fresh = await signSessionToken(claims, secret);
    response.cookies.set(SESSION_COOKIE, fresh, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
    });
  }
  return response;
}

// (dashboard) 실제 경로 + 관리자 경로 보호.
export const config = {
  matcher: ["/", "/accounts/:path*", "/settings", "/admin"],
};
