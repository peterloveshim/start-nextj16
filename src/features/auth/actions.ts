"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SIGNUP_TX_COOKIE } from "./constants";
import {
  issueIdentityCredentials,
  issuePhoneCode,
  verifyPhoneCode,
} from "./identity";
import { startLogin } from "./oidc-client";
import { findSubscriberByDi, insertSubscriber } from "./queries";
import { loginSchema, signupCompleteSchema, signupStartSchema } from "./schema";
import { createSession, clearSession } from "./session";
import {
  countVerifiedChannels,
  REQUIRED_CHANNEL_COUNT,
  VERIFICATION_CHANNELS,
  type VerificationChannel,
} from "./verification";

// 로그인 개시 Server Action: state/nonce 쿠키 설정 후 authorize 로 리다이렉트.
export async function loginAction(formData: FormData): Promise<void> {
  const parsed = loginSchema.parse({
    provider: formData.get("provider") ?? "pass",
  });
  const url = await startLogin(parsed.provider);
  redirect(url);
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/login");
}

// 가입 1단계: 기본정보 검증 → 인증번호 발급 → tx 쿠키 저장 → 인증 단계로 이동.
export async function startSignupAction(formData: FormData): Promise<void> {
  const parsed = signupStartSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    employer: formData.get("employer"),
  });
  if (!parsed.success) redirect("/signup?error=input");

  // 인증번호 발급(개발용으로 verify 화면에 노출됨).
  issuePhoneCode(parsed.data.phone);

  const cookieStore = await cookies();
  cookieStore.set(SIGNUP_TX_COOKIE, JSON.stringify(parsed.data), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600, // 10분
  });
  redirect("/signup?step=verify");
}

// 가입 2단계: tx 복원 → 인증번호 검증 → 4중 2 → CI/DI 발급 → 중복확인 → INSERT → 자동 로그인.
export async function completeSignupAction(formData: FormData): Promise<void> {
  const cookieStore = await cookies();
  const tx = cookieStore.get(SIGNUP_TX_COOKIE)?.value;
  if (!tx) redirect("/signup?error=expired");

  // 조작된 tx 쿠키 방어: 파싱 실패 시 안전 종료(redirect 는 catch 밖에서).
  let info: { name: string; phone: string; employer: string } | undefined;
  try {
    info = JSON.parse(tx) as { name: string; phone: string; employer: string };
  } catch {
    info = undefined;
  }
  if (!info) redirect("/signup?error=expired");

  // 조작된 tx 쿠키 방어: 파싱된 값도 가입 1단계 스키마로 재검증(서버측 Zod, spec §9).
  const revalidated = signupStartSchema.safeParse(info);
  if (!revalidated.success) redirect("/signup?error=expired");
  info = revalidated.data;

  // 코드 형식만 검증(부작용 없음 — OTP 소비 전 단계).
  const parsed = signupCompleteSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) redirect("/signup?step=verify&error=code");

  // 채널 검사를 OTP 소비보다 먼저 실행: 채널 미달 시 OTP가 소모되지 않아 재시도 가능.
  const channels = formData
    .getAll("channels")
    .map(String)
    .filter((c): c is VerificationChannel =>
      (VERIFICATION_CHANNELS as readonly string[]).includes(c),
    );
  if (countVerifiedChannels(channels) < REQUIRED_CHANNEL_COUNT) {
    redirect("/signup?step=verify&error=verify");
  }

  // OTP 소비는 코드 형식 + 채널 검사를 모두 통과한 후 마지막에 실행(단회성 소모 보호).
  if (!verifyPhoneCode(info.phone, parsed.data.code)) {
    redirect("/signup?step=verify&error=code");
  }

  const { ci, di } = issueIdentityCredentials({
    name: info.name,
    phone: info.phone,
  });

  // 서비스 내 중복가입(DI) 차단.
  const existing = await findSubscriberByDi(di);
  if (existing) redirect("/signup?step=verify&error=dup");

  const subscriber = await insertSubscriber({
    name: info.name,
    employer: info.employer,
    ci,
    di,
  });

  cookieStore.delete(SIGNUP_TX_COOKIE);
  // 신규 가입자는 항상 member 역할로 시작한다.
  await createSession({ sub: subscriber.id, ci, name: subscriber.name, role: "member" });
  redirect("/");
}
