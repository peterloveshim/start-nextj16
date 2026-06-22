import Link from "next/link";

import { formatKRW, formatPercent } from "@/lib/format";

import { calcReturnRate } from "../calc";
import { PENSION_TYPE_LABEL } from "../labels";
import type { PensionAccount } from "../types";

type AccountCardProps = {
  account: PensionAccount;
};

// 계좌 요약 카드 — 대시보드 목록에서 사용. 클릭 시 계좌 상세로 이동.
export function AccountCard({ account }: AccountCardProps) {
  const returnRate = calcReturnRate(account);

  return (
    <Link
      href={`/accounts/${account.id}`}
      className="block rounded-xl border border-black/10 p-5 transition-colors hover:bg-black/3 dark:border-white/15 dark:hover:bg-white/6"
    >
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-black/6 px-2.5 py-1 text-xs font-medium dark:bg-white/10">
          {PENSION_TYPE_LABEL[account.type]}
        </span>
        <span className="text-sm text-black/60 dark:text-white/60">
          {account.institution}
        </span>
      </div>

      <p className="mt-4 text-2xl font-semibold tracking-tight">
        {formatKRW(account.reserve)}
      </p>

      <div className="mt-1 flex items-center gap-2 text-sm">
        <span className="text-black/60 dark:text-white/60">수익률</span>
        {returnRate === undefined ? (
          <span className="text-black/50 dark:text-white/50">해당 없음</span>
        ) : (
          <span
            className={
              returnRate >= 0
                ? "font-medium text-emerald-600 dark:text-emerald-400"
                : "font-medium text-red-600 dark:text-red-400"
            }
          >
            {formatPercent(returnRate)}
          </span>
        )}
      </div>
    </Link>
  );
}
