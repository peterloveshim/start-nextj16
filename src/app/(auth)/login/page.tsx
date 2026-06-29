import { LoginButtons } from "@/features/auth";

// 로그인 화면. (auth) route group — 대시보드 셸과 분리된 단순 레이아웃.
export default function LoginPage(): React.ReactElement {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">퇴직연금 대시보드</h1>
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          본인 명의 간편인증으로 로그인하세요.
        </p>
      </div>
      <LoginButtons />
      <p className="text-center text-sm text-black/60 dark:text-white/60">
        아직 가입하지 않으셨나요?{" "}
        <a href="/signup" className="underline">
          가입하기
        </a>
      </p>
    </main>
  );
}
