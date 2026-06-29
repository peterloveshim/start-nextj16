import { describe, expect, it } from "vitest";

import { formatKRW, formatPercent } from "./format";

describe("formatKRW", () => {
  it("천단위 콤마 + 원", () => {
    expect(formatKRW(28000000)).toBe("28,000,000원");
  });
  it("0원", () => {
    expect(formatKRW(0)).toBe("0원");
  });
});

describe("formatPercent", () => {
  it("양수는 + 부호, 소수 2자리", () => {
    expect(formatPercent(16.666)).toBe("+16.67%");
  });
  it("음수는 부호 그대로", () => {
    expect(formatPercent(-3.5)).toBe("-3.50%");
  });
  it("0은 부호 없음", () => {
    expect(formatPercent(0)).toBe("0.00%");
  });
});
