import { Suspense } from "react";

import { getSession } from "@/features/auth";
import { getAllSubscribersWithAccounts } from "@/features/pension";
import { formatKRW } from "@/lib/format";

// 관리자 전용 조회. proxy 가 1차로 막지만 페이지에서도 role 재확인(방어 심도).
export default function AdminPage(): React.ReactElement {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        관리자 — 전체 가입자
      </h1>
      <Suspense
        fallback={<p className="text-sm text-black/60">불러오는 중…</p>}
      >
        <AdminTable />
      </Suspense>
    </div>
  );
}

async function AdminTable(): Promise<React.ReactElement> {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return (
      <p className="text-sm text-red-600">관리자만 접근할 수 있습니다.</p>
    );
  }
  const rows = await getAllSubscribersWithAccounts();
  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-black/10 text-black/60 dark:border-white/15">
        <tr>
          <th className="py-2">이름</th>
          <th className="py-2">역할</th>
          <th className="py-2">계좌 수</th>
          <th className="py-2 text-right">적립금 합계</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr
            key={r.id}
            className="border-b border-black/5 dark:border-white/10"
          >
            <td className="py-2">{r.name}</td>
            <td className="py-2">{r.role}</td>
            <td className="py-2">{r.accountCount}</td>
            <td className="py-2 text-right">{formatKRW(r.totalReserve)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
