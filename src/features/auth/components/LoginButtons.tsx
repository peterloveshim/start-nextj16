import { loginAction } from "@/features/auth";

// 가상 간편인증 제공자 선택 버튼. Server Component + form action.
export function LoginButtons(): React.ReactElement {
  return (
    <form action={loginAction} className="flex flex-col gap-3">
      <input type="hidden" name="provider" value="pass" />
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        PASS 간편인증으로 로그인 (가상)
      </button>
    </form>
  );
}
