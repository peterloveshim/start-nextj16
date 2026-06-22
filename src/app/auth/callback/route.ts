import {
  completeLogin,
  createSession,
  getSubscriberByCi,
} from "@/features/auth";

import type { NextRequest } from "next/server";

// OIDC 콜백: state 검증 → 토큰 교환 → CI → subscriber → 세션 발급.
export async function GET(request: NextRequest): Promise<Response> {
  const sp = request.nextUrl.searchParams;
  const code = sp.get("code");
  const state = sp.get("state");

  const fail = (reason: string): Response =>
    Response.redirect(new URL(`/login?error=${reason}`, request.url));

  if (!code || !state) return fail("invalid");

  const result = await completeLogin(code, state);
  if (!result) return fail("auth");

  const subscriber = await getSubscriberByCi(result.ci);
  if (!subscriber) return fail("nouser");

  await createSession({
    sub: subscriber.id,
    ci: result.ci,
    name: subscriber.name,
  });

  return Response.redirect(new URL("/", request.url));
}
