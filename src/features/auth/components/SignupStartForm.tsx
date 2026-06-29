import { startSignupAction } from "@/features/auth";

type SignupStartFormProps = { error?: string };

// 1단계 오류 메시지 맵 — "input": 입력값 오류, "expired": tx 쿠키 만료.
const ERROR_MESSAGE: Record<string, string> = {
  input: "입력값을 다시 확인하세요.",
  expired: "인증 시간이 만료되었습니다. 처음부터 다시 진행하세요.",
};

// 가입 1단계: 기본 정보 + 휴대폰. Server Component + form action.
export function SignupStartForm({
  error,
}: SignupStartFormProps): React.ReactElement {
  const errorMessage = error !== undefined ? ERROR_MESSAGE[error] : undefined;

  return (
    <form action={startSignupAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        이름
        <input
          name="name"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        휴대폰 번호 (예: 01012345678)
        <input
          name="phone"
          inputMode="numeric"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        회사명
        <input
          name="employer"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      {errorMessage !== undefined && (
        <p className="text-sm text-red-600">{errorMessage}</p>
      )}
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        휴대폰 인증번호 받기 (가상)
      </button>
    </form>
  );
}
