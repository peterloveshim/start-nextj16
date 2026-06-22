import { describe, expect, it } from "vitest";

import { signSessionToken, verifySessionToken } from "./jwt";

const secret = new TextEncoder().encode("test-secret-0123456789-abcdef-xyz");
const other = new TextEncoder().encode("other-secret-0123456789-abcdef-xy");
const claims = { sub: "sub-1", ci: "CI-1", name: "김퇴직" };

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
});
