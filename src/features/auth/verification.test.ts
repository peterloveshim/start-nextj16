import { describe, expect, it } from "vitest";

import {
  countVerifiedChannels,
  isIdentityVerified,
} from "./verification";

describe("isIdentityVerified (4중 2)", () => {
  it("0개 충족 → 차단", () => {
    expect(isIdentityVerified([])).toBe(false);
  });

  it("1개 충족 → 차단", () => {
    expect(isIdentityVerified(["idCard"])).toBe(false);
  });

  it("2개 충족 → 통과", () => {
    expect(isIdentityVerified(["idCard", "videoCall"])).toBe(true);
  });

  it("4개 충족 → 통과", () => {
    expect(
      isIdentityVerified([
        "idCard",
        "videoCall",
        "microDeposit",
        "accessMedia",
      ]),
    ).toBe(true);
  });

  it("같은 채널 2번은 1개로 친다 → 차단", () => {
    expect(countVerifiedChannels(["idCard", "idCard"])).toBe(1);
    expect(isIdentityVerified(["idCard", "idCard"])).toBe(false);
  });
});
