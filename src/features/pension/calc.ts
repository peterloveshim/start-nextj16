import type { PensionAccount } from "./types";

// 퇴직연금 파생값 계산 (순수 함수 — Phase 5에서 단위 테스트 대상)

/**
 * 계좌 수익률(%) = (적립금 - 원금) / 원금 × 100
 * DB형은 가입자 개인 수익률 개념이 없으므로 undefined 를 반환한다.
 * (code-style: null 대신 undefined 선호)
 */
export function calcReturnRate(account: PensionAccount): number | undefined {
  if (account.type === "DB") return undefined;
  if (account.principal === 0) return undefined;
  return ((account.reserve - account.principal) / account.principal) * 100;
}

/** 평가손익(원) = 적립금 - 원금 */
export function calcProfit(account: PensionAccount): number {
  return account.reserve - account.principal;
}

/** 전체 계좌 적립금 합계(원) */
export function sumReserve(accounts: PensionAccount[]): number {
  return accounts.reduce((total, account) => total + account.reserve, 0);
}
