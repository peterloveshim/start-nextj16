import { LoginButtons } from "@/features/auth/components/LoginButtons";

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
    </main>
  );
}
