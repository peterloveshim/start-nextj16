import { describe, expect, it } from "vitest";

import { buildAuthorizeUrl, generateNonce, generateState } from "./oidc";

describe("buildAuthorizeUrl", () => {
  it("authorize 경로에 OIDC 파라미터를 담는다", () => {
    const url = buildAuthorizeUrl({
      clientId: "retirement-dashboard",
      redirectUri: "http://localhost:3000/auth/callback",
      state: "st-1",
      nonce: "no-1",
      provider: "pass",
    });
    const parsed = new URL(url, "http://localhost:3000");
    expect(parsed.pathname).toBe("/idp/authorize");
    expect(parsed.searchParams.get("response_type")).toBe("code");
    expect(parsed.searchParams.get("client_id")).toBe("retirement-dashboard");
    expect(parsed.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/auth/callback",
    );
    expect(parsed.searchParams.get("state")).toBe("st-1");
    expect(parsed.searchParams.get("nonce")).toBe("no-1");
    expect(parsed.searchParams.get("provider")).toBe("pass");
    expect(parsed.searchParams.get("scope")).toBe("openid");
  });
});

describe("generateState / generateNonce", () => {
  it("호출마다 서로 다른 값을 만든다", () => {
    expect(generateState()).not.toBe(generateState());
    expect(generateNonce()).not.toBe(generateNonce());
  });
});
