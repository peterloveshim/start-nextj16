import { describe, expect, it } from "vitest";

import {
  consumeCode,
  getCiByAccessToken,
  issueCode,
  putAccessToken,
} from "./store";

const base = {
  ci: "CI-1",
  nonce: "no-1",
  clientId: "retirement-dashboard",
  redirectUri: "http://localhost:3000/auth/callback",
};

describe("issueCode / consumeCode", () => {
  it("발급한 코드를 한 번 소비하면 레코드를 돌려준다", () => {
    const code = issueCode(base);
    const rec = consumeCode(code);
    expect(rec?.ci).toBe("CI-1");
    expect(rec?.nonce).toBe("no-1");
  });

  it("같은 코드를 두 번 소비하면 두 번째는 undefined (단일사용)", () => {
    const code = issueCode(base);
    consumeCode(code);
    expect(consumeCode(code)).toBeUndefined();
  });

  it("존재하지 않는 코드는 undefined", () => {
    expect(consumeCode("nope")).toBeUndefined();
  });

  it("만료된 코드는 undefined", () => {
    const code = issueCode(base, 1_000);
    // 발급 시점 1_000ms, 5분 후 이후 시각으로 소비
    expect(consumeCode(code, 1_000 + 5 * 60_000 + 1)).toBeUndefined();
  });
});

describe("access token 스토어", () => {
  it("발급한 access token 으로 ci 를 되찾는다", () => {
    const token = putAccessToken("CI-9");
    expect(getCiByAccessToken(token)).toBe("CI-9");
  });
});
