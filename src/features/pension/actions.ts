"use server";

import { updateTag } from "next/cache";

import { getSession } from "@/features/auth";

import { writeHoldingWeights, writeSubscriber } from "./mutations";
import { updateSubscriberSchema, updateWeightsSchema } from "./schema";

import type { ActionState } from "./types";

// 가입자 정보 수정(useActionState 시그니처). 인증 재검증 → 서버 Zod → 본인범위 쓰기 → updateTag.
export async function updateSubscriberAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { ok: false, message: "로그인이 필요합니다." };

  const parsed = updateSubscriberSchema.safeParse({
    name: formData.get("name"),
    employer: formData.get("employer"),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "입력값을 확인하세요." };
  }

  await writeSubscriber(session.sub, parsed.data);
  // read-your-own-writes: 다음 렌더에서 캐시된 getSubscriber('subscriber' 태그)가 신선값.
  updateTag("subscriber");
  return { ok: true, message: "저장되었습니다." };
}

// 운용상품 비중 변경(객체 인자 — useOptimistic + startTransition 에서 호출).
export async function updateHoldingWeightsAction(input: {
  accountId: string;
  weights: { holdingId: string; weight: number }[];
}): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { ok: false, message: "로그인이 필요합니다." };

  const parsed = updateWeightsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "비중을 확인하세요." };
  }

  const result = await writeHoldingWeights(
    parsed.data.accountId,
    session.sub,
    parsed.data.weights,
  );
  if (!result.ok) return result;

  // 계좌 목록·해당 계좌 태그 무효화(read-your-own-writes).
  updateTag("accounts");
  updateTag(`account-${parsed.data.accountId}`);
  return { ok: true, message: "비중이 변경되었습니다." };
}
