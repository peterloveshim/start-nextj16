"use client";

import { useOptimistic, useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import { formatKRW } from "@/lib/format";

// 같은 feature 내부 → 상대경로(배럴은 server-only queries 재export 라 client 에서 금지).
import { updateHoldingWeightsAction } from "../actions";
import { evaluationFromWeight, sumWeights } from "../calc";

type EditorHolding = {
  id: string;
  name: string;
  category: string;
  weight: number;
};

type HoldingWeightEditorProps = {
  accountId: string;
  reserve: number;
  holdings: EditorHolding[];
};

// 운용상품 비중 편집기. useOptimistic 로 서버 확정 전 즉시 반영(실패 시 롤백),
// updateTag(액션) + router.refresh(성공 시)로 확정값을 다시 가져온다.
export function HoldingWeightEditor({
  accountId,
  reserve,
  holdings,
}: HoldingWeightEditorProps): React.ReactElement {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // 안내 메시지 + 성공/실패 구분(색상). 성공은 초록, 실패/검증오류는 빨강.
  const [message, setMessage] = useState<
    { text: string; ok: boolean } | undefined
  >(undefined);

  // 입력 중인 draft(제어 컴포넌트). 서버 확정값(holdings)으로 초기화.
  const [draft, setDraft] = useState<EditorHolding[]>(holdings);

  // 서버 확정 holdings 에 대한 낙관적 상태. 저장 누르면 draft 를 낙관적으로 표시.
  const [optimistic, setOptimistic] = useOptimistic(holdings);

  const total = sumWeights(draft);

  const setWeight = (id: string, weight: number): void => {
    setDraft((prev) =>
      prev.map((h) => (h.id === id ? { ...h, weight } : h)),
    );
  };

  const onSave = (): void => {
    if (total !== 100) {
      setMessage({ text: "비중의 합은 100% 여야 합니다.", ok: false });
      return;
    }
    setMessage(undefined);
    startTransition(async () => {
      // 낙관적 반영(트랜지션 동안 표시).
      setOptimistic(draft);
      const result = await updateHoldingWeightsAction({
        accountId,
        weights: draft.map((h) => ({ holdingId: h.id, weight: h.weight })),
      });
      if (result.message) {
        setMessage({ text: result.message, ok: result.ok });
      }
      // 성공 시 서버 컴포넌트를 새로고침 → 확정 holdings 가 props 로 갱신되어 정합.
      if (result.ok) router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-black/10 dark:divide-white/10">
        {draft.map((h) => {
          // 평가액 표시: 저장 전엔 서버 확정 비중, 트랜지션 중엔 낙관 비중 기준.
          const shown = optimistic.find((o) => o.id === h.id) ?? h;
          return (
            <li key={h.id} className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium">{h.name}</p>
                <p className="text-xs text-black/50 dark:text-white/50">
                  {h.category} ·{" "}
                  {formatKRW(evaluationFromWeight(reserve, shown.weight))}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={h.weight}
                  onChange={(e) => setWeight(h.id, Number(e.target.value))}
                  className="w-20 rounded-lg border border-black/15 px-2 py-1 text-right dark:border-white/20"
                />
                %
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between text-sm">
        <span className={total === 100 ? "text-black/60" : "text-red-600"}>
          합계 {total}%
        </span>
        {message && (
          <span className={message.ok ? "text-green-600" : "text-red-600"}>
            {message.text}
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={onSave}
        disabled={isPending || total !== 100}
        className="self-start rounded-lg bg-foreground px-4 py-2 text-sm text-background disabled:opacity-60"
      >
        {isPending ? "변경 중…" : "비중 변경"}
      </button>
    </div>
  );
}
