import { cookies } from "next/headers";

import { SIGNUP_TX_COOKIE } from "../constants";
import { getPendingPhoneCode } from "../identity";

import { SignupStartForm } from "./SignupStartForm";
import { SignupVerifyForm } from "./SignupVerifyForm";

type SignupFlowProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// 가입 단계 분기. cacheComponents 전역 활성이므로 page 의 <Suspense> 안쪽에서 실행된다.
// (cookies()/searchParams 접근 = 동적). 비즈니스 로직은 feature 가 소유(app 은 조립만).
export async function SignupFlow({
  searchParams,
}: SignupFlowProps): Promise<React.ReactElement> {
  const sp = await searchParams;
  const step = typeof sp.step === "string" ? sp.step : undefined;
  const error = typeof sp.error === "string" ? sp.error : undefined;

  if (step === "verify") {
    const cookieStore = await cookies();
    const tx = cookieStore.get(SIGNUP_TX_COOKIE)?.value;
    let phone: string | undefined;
    try {
      phone = tx ? (JSON.parse(tx) as { phone: string }).phone : undefined;
    } catch {
      phone = undefined;
    }
    const devCode = phone ? getPendingPhoneCode(phone) : undefined;
    return <SignupVerifyForm devCode={devCode} error={error} />;
  }

  return <SignupStartForm error={error} />;
}
