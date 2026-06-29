import { describe, expect, it } from "vitest";

import { shouldRefreshSession } from "./jwt";

const THRESHOLD = 15 * 60;

describe("shouldRefreshSession", () => {
  it("만료까지 임계값보다 많이 남으면 갱신 안 함", () => {
    expect(shouldRefreshSession(3600, 0, THRESHOLD)).toBe(false);
  });
  it("만료까지 임계값 이내면 갱신", () => {
    expect(shouldRefreshSession(600, 0, THRESHOLD)).toBe(true);
  });
  it("이미 만료된 토큰은 갱신 대상 아님", () => {
    expect(shouldRefreshSession(-10, 0, THRESHOLD)).toBe(false);
  });
});
