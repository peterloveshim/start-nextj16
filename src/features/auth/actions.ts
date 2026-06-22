"use server";

import { redirect } from "next/navigation";

import { startLogin } from "./oidc-client";
import { loginSchema } from "./schema";
import { clearSession } from "./session";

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
