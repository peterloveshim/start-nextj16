import { describe, expect, it } from "vitest";

import { calcProfit, calcReturnRate, evaluationFromWeight, sumReserve, sumWeights } from "./calc";
import type { PensionAccount } from "./types";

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

const dcAccount: PensionAccount = {
  id: "a1",
  subscriberId: "s1",
  type: "DC",
  institution: "x",
  accountNumber: "n",
  reserve: 12000000,
  principal: 10000000,
  openedAt: "2020-01-01",
  holdings: [],
};

describe("calcReturnRate", () => {
  it("DC형은 (적립금-원금)/원금*100", () => {
    expect(calcReturnRate(dcAccount)).toBeCloseTo(20);
  });
  it("DB형은 undefined", () => {
    expect(calcReturnRate({ ...dcAccount, type: "DB" })).toBeUndefined();
  });
  it("원금 0이면 undefined", () => {
    expect(calcReturnRate({ ...dcAccount, principal: 0 })).toBeUndefined();
  });
});

describe("calcProfit", () => {
  it("적립금 - 원금", () => {
    expect(calcProfit(dcAccount)).toBe(2000000);
  });
});

describe("sumReserve", () => {
  it("적립금 합계", () => {
    expect(sumReserve([dcAccount, { ...dcAccount, reserve: 3000000 }])).toBe(
      15000000,
    );
  });
  it("빈 배열은 0", () => {
    expect(sumReserve([])).toBe(0);
  });
});
