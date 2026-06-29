import { describe, expect, it } from "vitest";

import {
  getPendingPhoneCode,
  issueIdentityCredentials,
  issuePhoneCode,
  verifyPhoneCode,
} from "./identity";

describe("휴대폰 인증번호", () => {
  it("발급한 코드는 getPendingPhoneCode 로 조회된다(개발용 노출)", () => {
    const code = issuePhoneCode("01000000001");
    expect(getPendingPhoneCode("01000000001")).toBe(code);
  });

  it("일치하는 코드는 검증 통과", () => {
    const code = issuePhoneCode("01000000002");
    expect(verifyPhoneCode("01000000002", code)).toBe(true);
  });

  it("틀린 코드는 실패", () => {
    issuePhoneCode("01000000003");
    expect(verifyPhoneCode("01000000003", "000000")).toBe(false);
  });

  it("이미 검증된 코드는 재사용 불가(단일사용)", () => {
    const code = issuePhoneCode("01000000004");
    expect(verifyPhoneCode("01000000004", code)).toBe(true);
    expect(verifyPhoneCode("01000000004", code)).toBe(false);
    expect(getPendingPhoneCode("01000000004")).toBeUndefined();
  });
});

describe("issueIdentityCredentials", () => {
  it("CI/DI 를 발급하고 결정적이다", () => {
    const a = issueIdentityCredentials({ name: "김퇴직", phone: "01055556666" });
    const b = issueIdentityCredentials({ name: "김퇴직", phone: "01055556666" });
    expect(a.ci.startsWith("CI-")).toBe(true);
    expect(a.di.startsWith("DI-")).toBe(true);
    expect(a).toEqual(b);
  });
});
