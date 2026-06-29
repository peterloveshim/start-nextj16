import { describe, expect, it } from "vitest";

import { signSessionToken, verifySessionToken } from "./jwt";

const secret = new TextEncoder().encode("test-secret-0123456789-abcdef-xyz");
const other = new TextEncoder().encode("other-secret-0123456789-abcdef-xy");
const claims = { sub: "sub-1", ci: "CI-1", name: "김퇴직", role: "member" as const };

describe("signSessionToken / verifySessionToken", () => {
  it("서명한 토큰을 같은 시크릿으로 검증하면 클레임이 왕복된다", async () => {
    const token = await signSessionToken(claims, secret);
    expect(await verifySessionToken(token, secret)).toEqual(claims);
  });

  it("다른 시크릿으로 검증하면 undefined", async () => {
    const token = await signSessionToken(claims, secret);
    expect(await verifySessionToken(token, other)).toBeUndefined();
  });

  it("변조된 토큰은 undefined", async () => {
    const token = await signSessionToken(claims, secret);
    expect(await verifySessionToken(`${token}x`, secret)).toBeUndefined();
  });

  it("만료된 토큰은 undefined", async () => {
    const token = await signSessionToken(claims, secret, "0s");
    await new Promise((r) => setTimeout(r, 1100));
    expect(await verifySessionToken(token, secret)).toBeUndefined();
  });

  it("admin role 을 왕복 보존한다", async () => {
    const testSecret = new TextEncoder().encode("test-secret");
    const token = await signSessionToken(
      { sub: "s1", ci: "c1", name: "관리자", role: "admin" },
      testSecret,
    );
    const result = await verifySessionToken(token, testSecret);
    expect(result?.role).toBe("admin");
  });

  it("role 이 없는 토큰은 무효(undefined)", async () => {
    const testSecret = new TextEncoder().encode("test-secret");
    const { SignJWT } = await import("jose");
    const bad = await new SignJWT({ sub: "s1", ci: "c1", name: "n" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(testSecret);
    expect(await verifySessionToken(bad, testSecret)).toBeUndefined();
  });
});
