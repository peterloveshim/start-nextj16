import { Suspense } from "react";

import Link from "next/link";

import { SessionBadge } from "@/features/auth";

// 대시보드 공통 셸. 헤더의 신원은 세션에서 읽는다(로그인 결과가 관찰되도록).
// getSession 은 런타임(cookies) 데이터라 <Suspense> 안쪽에서 호출한다.
export default function DashboardLayout(props: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-5">
      <header className="flex items-center justify-between border-b border-black/10 py-5 dark:border-white/15">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          퇴직연금 대시보드
        </Link>
        <nav className="flex items-center gap-4">
          <Link
            href="/settings"
            className="text-sm text-black/60 hover:underline dark:text-white/60"
          >
            내 정보
          </Link>
          <Suspense
            fallback={
              <span className="text-sm text-black/40 dark:text-white/40">
                …
              </span>
            }
          >
            <SessionBadge />
          </Suspense>
        </nav>
      </header>
      <main className="flex-1 py-8">{props.children}</main>
    </div>
  );
}
