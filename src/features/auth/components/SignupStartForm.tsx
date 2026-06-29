import { startSignupAction } from "@/features/auth";

type SignupStartFormProps = { error?: string };

// 가입 1단계: 기본 정보 + 휴대폰. Server Component + form action.
export function SignupStartForm({
  error,
}: SignupStartFormProps): React.ReactElement {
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
      {error === "input" && (
        <p className="text-sm text-red-600">입력값을 다시 확인하세요.</p>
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
