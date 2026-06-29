import { describe, expect, it } from "vitest";

import { evaluationFromWeight, sumWeights } from "./calc";

describe("sumWeights", () => {
  it("비중 합을 더한다", () => {
    expect(sumWeights([{ weight: 60 }, { weight: 40 }])).toBe(100);
  });

  it("빈 배열은 0", () => {
    expect(sumWeights([])).toBe(0);
  });
});

describe("evaluationFromWeight", () => {
  it("적립금 * 비중 / 100 을 반올림한다", () => {
    expect(evaluationFromWeight(10_000_000, 30)).toBe(3_000_000);
  });

  it("반올림 처리", () => {
    expect(evaluationFromWeight(10_000_000, 33)).toBe(3_300_000);
    expect(evaluationFromWeight(999, 50)).toBe(500); // 499.5 → 500
  });
});
