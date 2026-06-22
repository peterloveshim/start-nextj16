// 표시용 포맷 유틸 (재사용)

/** 숫자를 원화(KRW) 문자열로 포맷 — 예: 28000000 → "28,000,000원" */
export function formatKRW(value: number): string {
  return `${value.toLocaleString("ko-KR")}원`;
}

/** 비율(%)을 부호 포함 문자열로 포맷 — 예: 16.666 → "+16.67%" */
export function formatPercent(value: number, fractionDigits = 2): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(fractionDigits)}%`;
}
