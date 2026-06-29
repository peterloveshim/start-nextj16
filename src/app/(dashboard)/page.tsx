import { Suspense } from "react";

import Link from "next/link";

import {
  AccountCard,
  getAccounts,
  PENSION_TYPE_LABEL,
  PENSION_TYPES,
  sumReserve,
  type PensionType,
} from "@/features/pension";
import { getSession } from "@/features/auth";
import { formatKRW } from "@/lib/format";

function isPensionType(value: string | undefined): value is PensionType {
  return value === "DB" || value === "DC" || value === "IRP";
}

// 작은 sub-component (필터 링크) — 한 파일 1컴포넌트 원칙의 예외 허용 범위
type FilterLinkProps = { label: string; href: string; active: boolean };
function FilterLink({ label, href, active }: FilterLinkProps) {
  return (
    <Link
      href={href}
      className={
        active
          ? "rounded-full bg-foreground px-3 py-1.5 text-sm text-background"
          : "rounded-full border border-black/15 px-3 py-1.5 text-sm hover:bg-black/4 dark:border-white/20 dark:hover:bg-white/6"
      }
    >
      {label}
    </Link>
  );
}

// 대시보드 홈 — searchParams(type)로 제도 유형 필터.
// cacheComponents 에서 searchParams 접근은 페이지를 동적으로 만든다.
// 따라서 페이지 본체는 정적 셸(제목)만 두고, searchParams 에 의존하는 부분을
// <Suspense> 안쪽으로 분리한다. props.searchParams 는 await 하지 않고 그대로 넘긴다.
export default function DashboardPage(props: PageProps<"/">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-sm font-medium text-black/60 dark:text-white/60">
        내 퇴직연금
      </h1>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

// 동적 슬롯: searchParams 를 await 하고 계좌 목록을 조회·렌더한다(<Suspense> 안쪽).
type DashboardContentProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};
async function DashboardContent({ searchParams }: DashboardContentProps) {
  const sp = await searchParams;
  const rawType = Array.isArray(sp.type) ? sp.type[0] : sp.type;
  const selected = isPensionType(rawType) ? rawType : undefined;

  const session = await getSession();
  if (!session) return null; // proxy 가 막지만 방어적으로
  const accounts = await getAccounts(session.sub, selected);
  const total = sumReserve(accounts);

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-sm text-black/60 dark:text-white/60">
          {selected ? `${PENSION_TYPE_LABEL[selected]} 적립금` : "총 적립금"}
        </p>
        <p className="text-3xl font-semibold tracking-tight">
          {formatKRW(total)}
        </p>
      </section>

      <nav className="flex flex-wrap gap-2">
        <FilterLink label="전체" href="/" active={selected === undefined} />
        {PENSION_TYPES.map((type) => (
          <FilterLink
            key={type}
            label={PENSION_TYPE_LABEL[type]}
            href={`/?type=${type}`}
            active={selected === type}
          />
        ))}
      </nav>

      {accounts.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          해당 유형의 계좌가 없습니다.
        </p>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2">
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </section>
      )}
    </div>
  );
}

// <Suspense> fallback: 적립금 요약·계좌 카드가 스트리밍되기 전 스켈레톤.
function DashboardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden>
      <div className="flex flex-col gap-2">
        <div className="h-4 w-20 rounded bg-black/8 dark:bg-white/8" />
        <div className="h-9 w-48 rounded bg-black/10 dark:bg-white/10" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-16 rounded-full bg-black/8 dark:bg-white/8"
          />
        ))}
      </div>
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
