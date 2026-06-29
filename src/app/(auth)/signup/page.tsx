import { Suspense } from "react";

import { SignupFlow } from "@/features/auth";

// 가입 화면. (auth) route group. 조립만 — 단계 분기/검증은 SignupFlow(feature)가 담당.
export default function SignupPage(props: PageProps<"/signup">): React.ReactElement {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">가입하기</h1>
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          휴대폰 본인확인과 비대면 실명확인으로 가입합니다 (가상).
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-black/60">불러오는 중…</p>}>
        <SignupFlow searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
