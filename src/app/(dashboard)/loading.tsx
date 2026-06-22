// 라우트 세그먼트 로딩 UI (Next.js 파일 컨벤션).
// loading.tsx 는 page.tsx 와 그 하위를 자동으로 <Suspense> 로 감싼다.
// → 다른 라우트에서 이 세그먼트로 네비게이션할 때 "즉시" 보이는 로딩 상태.
//
// 참고: 페이지 내부에 명시적 <Suspense> 를 따로 둔 경우, 정적 셸은 즉시 뜨고
//       이 fallback 은 주로 최초 네비게이션 시점에 잠깐 보인다.
export default function DashboardLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden>
      <div className="h-4 w-20 rounded bg-black/8 dark:bg-white/8" />
      <div className="h-9 w-48 rounded bg-black/10 dark:bg-white/10" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-lg border border-black/10 dark:border-white/15"
          />
        ))}
      </div>
    </div>
  );
}
