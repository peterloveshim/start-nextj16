import { describe, expect, it } from "vitest";

import { updateSubscriberSchema, updateWeightsSchema } from "./schema";

describe("updateSubscriberSchema", () => {
  it("정상 입력 통과", () => {
    expect(
      updateSubscriberSchema.safeParse({ name: "김퇴직", employer: "퇴직연금㈜" })
        .success,
    ).toBe(true);
  });

  it("빈 이름 거부", () => {
    expect(
      updateSubscriberSchema.safeParse({ name: " ", employer: "회사" }).success,
    ).toBe(false);
  });
});

describe("updateWeightsSchema", () => {
  const base = {
    accountId: "acc-1",
    weights: [
      { holdingId: "h1", weight: 60 },
      { holdingId: "h2", weight: 40 },
    ],
  };

  it("합 100 통과", () => {
    expect(updateWeightsSchema.safeParse(base).success).toBe(true);
  });

  it("합 99 거부", () => {
    const bad = { ...base, weights: [{ holdingId: "h1", weight: 99 }] };
    expect(updateWeightsSchema.safeParse(bad).success).toBe(false);
  });

  it("합 101 거부", () => {
    const bad = {
      accountId: "acc-1",
      weights: [
        { holdingId: "h1", weight: 60 },
        { holdingId: "h2", weight: 41 },
      ],
    };
    expect(updateWeightsSchema.safeParse(bad).success).toBe(false);
  });

  it("음수 비중 거부", () => {
    const bad = {
      accountId: "acc-1",
      weights: [
        { holdingId: "h1", weight: -10 },
        { holdingId: "h2", weight: 110 },
      ],
    };
    expect(updateWeightsSchema.safeParse(bad).success).toBe(false);
  });
});
