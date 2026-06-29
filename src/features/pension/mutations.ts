import "server-only";

import { createServiceClient } from "@/lib/supabase/service";

import { evaluationFromWeight } from "./calc";

// 가입자 정보 변경(관리자 권한 — service_role, RLS 우회). 호출자(액션)가 본인 id 를 넘긴다.
export async function writeSubscriber(
  id: string,
  input: { name: string; employer: string },
): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("subscribers")
    .update({ name: input.name, employer: input.employer })
    .eq("id", id);

  if (error) throw new Error(`가입자 정보 변경 실패: ${error.message}`);
}

// 운용상품 비중 변경. 계좌가 본인(subscriberId) 소유인지 먼저 확인하고,
// 각 holding 의 weight 와 evaluation(적립금 기준 재계산)을 갱신한다.
export async function writeHoldingWeights(
  accountId: string,
  subscriberId: string,
  weights: { holdingId: string; weight: number }[],
): Promise<{ ok: boolean; message?: string }> {
  const supabase = createServiceClient();

  // 1) 소유권 확인 + 적립금 조회(평가액 재계산용).
  const { data: account, error: accErr } = await supabase
    .from("pension_accounts")
    .select("id, reserve")
    .eq("id", accountId)
    .eq("subscriber_id", subscriberId)
    .maybeSingle();

  if (accErr) throw new Error(`계좌 확인 실패: ${accErr.message}`);
  if (!account) return { ok: false, message: "본인 명의 계좌가 아닙니다." };

  // 2) 각 holding 갱신(account_id 로 범위 제한 — 다른 계좌 holding 변경 방지).
  for (const w of weights) {
    const { error } = await supabase
      .from("holdings")
      .update({
        weight: w.weight,
        evaluation: evaluationFromWeight(account.reserve, w.weight),
      })
      .eq("id", w.holdingId)
      .eq("account_id", accountId);

    if (error) throw new Error(`운용상품 변경 실패: ${error.message}`);
  }

  return { ok: true };
}
