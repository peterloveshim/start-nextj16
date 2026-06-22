import Link from "next/link";

import { getSubscriber } from "@/features/pension";

// 대시보드 공통 셸. route group (dashboard)는 URL에 세그먼트를 추가하지 않으므로
// 이 레이아웃의 라우트 타입은 '/' 이다.
export default async function DashboardLayout(props: LayoutProps<"/">) {
  const subscriber = await getSubscriber();

  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-5">
      <header className="flex items-center justify-between border-b border-black/10 py-5 dark:border-white/15">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          퇴직연금 대시보드
        </Link>
        <span className="text-sm text-black/60 dark:text-white/60">
          {subscriber.name}님 · {subscriber.employer}
        </span>
      </header>
      <main className="flex-1 py-8">{props.children}</main>
    </div>
  );
}
