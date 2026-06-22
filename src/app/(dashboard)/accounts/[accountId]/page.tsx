import { Suspense } from "react";

import Link from "next/link";
import { notFound } from "next/navigation";

import {
  calcProfit,
  calcReturnRate,
  getAccountById,
  PENSION_TYPE_LABEL,
} from "@/features/pension";
import { formatKRW, formatPercent } from "@/lib/format";

// 동적 세그먼트 [accountId]. Next.js 16 + cacheComponents 에서는 params 접근이
// 페이지를 동적으로 만든다. 따라서 페이지 본체는 "정적 셸"만 렌더하고,
// params 에 의존하는 부분은 <Suspense> 경계 안의 비동기 컴포넌트로 분리한다(PPR).
// → 정적 셸(뒤로가기 링크)은 즉시 프리렌더되어 스트리밍되고, 계좌 데이터는 준비되면 채워진다.
//
// 핵심: props.params 를 여기서 await 하지 않는다. Promise 그대로 자식에 넘겨
//       suspend 지점이 <Suspense> 안쪽에 머물게 한다.
export default function AccountDetailPage(
  props: PageProps<"/accounts/[accountId]">,
) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href="/"
          className="text-sm text-black/60 hover:underline dark:text-white/60"
        >
          ← 대시보드로
        </Link>
      </div>

      <Suspense fallback={<AccountDetailSkeleton />}>
        <AccountDetail params={props.params} />
      </Suspense>
    </div>
  );
}

// 동적 슬롯: params 를 await 하고 계좌를 조회해 렌더한다(<Suspense> 안쪽).
type AccountDetailProps = { params: Promise<{ accountId: string }> };
async function AccountDetail({ params }: AccountDetailProps) {
  const { accountId } = await params;
  const account = await getAccountById(accountId);

  // 존재하지 않는 계좌 → not-found 처리 (cached scope 가 아니라 여기서)
  if (!account) notFound();

  const returnRate = calcReturnRate(account);
  const profit = calcProfit(account);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {PENSION_TYPE_LABEL[account.type]}
        </h1>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          {account.institution} · {account.accountNumber} · 가입{" "}
          {account.openedAt}
        </p>
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="적립금" value={formatKRW(account.reserve)} />
        <Stat label="납입원금" value={formatKRW(account.principal)} />
        <Stat label="평가손익" value={formatKRW(profit)} />
        <Stat
          label="수익률"
          value={returnRate === undefined ? "해당 없음" : formatPercent(returnRate)}
        />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-medium text-black/60 dark:text-white/60">
          운용상품
        </h2>
        {account.holdings.length === 0 ? (
          <p className="text-sm text-black/60 dark:text-white/60">
            DB형은 회사가 적립금을 운용하므로 개별 운용상품이 없습니다.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-black/10 dark:divide-white/10">
            {account.holdings.map((holding) => (
              <li
                key={holding.id}
                className="flex items-center justify-between py-3"
              >
                <div>
                  <p className="font-medium">{holding.name}</p>
                  <p className="text-xs text-black/50 dark:text-white/50">
                    {holding.category} · 비중 {holding.weight}%
                  </p>
                </div>
                <p className="text-sm font-medium">
                  {formatKRW(holding.evaluation)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

type StatProps = { label: string; value: string };
function Stat({ label, value }: StatProps) {
  return (
    <div className="rounded-lg border border-black/10 p-4 dark:border-white/15">
      <p className="text-xs text-black/55 dark:text-white/55">{label}</p>
      <p className="mt-1 text-base font-semibold tracking-tight">{value}</p>
    </div>
  );
}

// <Suspense> fallback: 계좌 데이터가 스트리밍되기 전 보여줄 스켈레톤.
function AccountDetailSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-8" aria-hidden>
      <div className="flex flex-col gap-2">
        <div className="h-7 w-24 rounded bg-black/10 dark:bg-white/10" />
        <div className="h-4 w-64 rounded bg-black/8 dark:bg-white/8" />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-20 rounded-lg border border-black/10 dark:border-white/15"
          />
        ))}
      </div>
    </div>
  );
}
