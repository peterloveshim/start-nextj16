import { completeSignupAction } from "@/features/auth";

type SignupVerifyFormProps = { devCode?: string; error?: string };

// 비대면 실명확인 채널 라벨(4종). 최소 2개 체크해야 통과.
const CHANNELS: { value: string; label: string }[] = [
  { value: "idCard", label: "신분증 사본 제출" },
  { value: "videoCall", label: "영상통화 확인" },
  { value: "microDeposit", label: "기존 계좌 1원 이체 인증" },
  { value: "accessMedia", label: "접근매체(보안카드/OTP) 확인" },
];

const ERROR_MESSAGE: Record<string, string> = {
  code: "인증번호가 올바르지 않습니다.",
  verify: "비대면 실명확인은 최소 2가지를 충족해야 합니다.",
  dup: "이미 가입된 사용자입니다.",
  expired: "인증 시간이 만료되었습니다. 처음부터 다시 진행하세요.",
};

// 가입 2단계: 인증번호 + 비대면 실명확인(4중 2). Server Component + form action.
export function SignupVerifyForm({
  devCode,
  error,
}: SignupVerifyFormProps): React.ReactElement {
  return (
    <form action={completeSignupAction} className="flex flex-col gap-4">
      {devCode && (
        <p className="rounded-lg bg-black/5 px-3 py-2 text-sm dark:bg-white/10">
          개발용 인증번호: <strong>{devCode}</strong>
        </p>
      )}
      <label className="flex flex-col gap-1 text-sm">
        인증번호 6자리
        <input
          name="code"
          inputMode="numeric"
          required
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">
          비대면 실명확인 (2가지 이상 선택)
        </legend>
        {CHANNELS.map((c) => (
          <label key={c.value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="channels" value={c.value} />
            {c.label}
          </label>
        ))}
      </fieldset>
      {error && ERROR_MESSAGE[error] && (
        <p className="text-sm text-red-600">{ERROR_MESSAGE[error]}</p>
      )}
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        가입 완료
      </button>
    </form>
  );
}
