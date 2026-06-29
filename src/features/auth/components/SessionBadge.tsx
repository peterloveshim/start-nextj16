import Link from "next/link";

import { getSession, logoutAction } from "@/features/auth";

// 로그인한 사용자 이름 + 로그아웃. getSession 은 cookies() 의존이라
// 레이아웃에서 <Suspense> 로 감싸 호출한다(cacheComponents).
export async function SessionBadge(): Promise<React.ReactElement> {
  const session = await getSession();
  return (
    <div className="flex items-center gap-3 text-sm text-black/60 dark:text-white/60">
      {session?.role === "admin" && (
        <Link href="/admin" className="underline hover:no-underline">
          관리자
        </Link>
      )}
      <span>{session ? `${session.name}님` : "게스트"}</span>
      <form action={logoutAction}>
        <button type="submit" className="underline hover:no-underline">
          로그아웃
        </button>
      </form>
    </div>
  );
}
