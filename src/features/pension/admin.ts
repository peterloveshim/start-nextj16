import "server-only";

import { createServiceClient } from "@/lib/supabase/service";

export type AdminSubscriberRow = {
  id: string;
  name: string;
  role: string;
  accountCount: number;
  totalReserve: number;
};

// 관리자 전용: 전체 가입자 + 계좌 요약. service_role(RLS 우회), 캐시하지 않음.
export async function getAllSubscribersWithAccounts(): Promise<
  AdminSubscriberRow[]
> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, role, pension_accounts (reserve)")
    .order("name", { ascending: true });

  if (error) throw new Error(`관리자 조회 실패: ${error.message}`);

  return (data ?? []).map((s) => {
    // supabase-js 가 중첩 관계를 배열로 추론하므로 그대로 사용한다.
    const accounts = s.pension_accounts ?? [];
    return {
      id: s.id,
      name: s.name,
      role: s.role,
      accountCount: accounts.length,
      totalReserve: accounts.reduce(
        (sum: number, a: { reserve: number }) => sum + a.reserve,
        0,
      ),
    };
  });
}
