import "server-only";

import { cookies } from "next/headers";

import { SESSION_COOKIE } from "./constants";
import { signSessionToken, verifySessionToken } from "./jwt";

import type { SessionClaims } from "./types";

function sessionSecret(): Uint8Array {
  return new TextEncoder().encode(process.env.SESSION_SECRET!);
}

// 세션 JWT 발급 + httpOnly 쿠키 설정. Route Handler / Server Action 에서만 호출.
export async function createSession(claims: SessionClaims): Promise<void> {
  const token = await signSessionToken(claims, sessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60, // 1시간
  });
}

// 현재 세션 클레임 읽기(쿠키 + 검증). 미인증/무효면 undefined.
export async function getSession(): Promise<SessionClaims | undefined> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return undefined;
  return verifySessionToken(token, sessionSecret());
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
