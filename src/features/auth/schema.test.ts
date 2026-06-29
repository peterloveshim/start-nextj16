import { describe, expect, it } from "vitest";

import { signupCompleteSchema, signupStartSchema } from "./schema";

describe("signupStartSchema", () => {
  it("정상 입력 통과", () => {
    const r = signupStartSchema.safeParse({
      name: "김퇴직",
      phone: "01012345678",
      employer: "퇴직연금㈜",
    });
    expect(r.success).toBe(true);
  });

  it("휴대폰 형식 위반 거부", () => {
    const r = signupStartSchema.safeParse({
      name: "김퇴직",
      phone: "010-1234",
      employer: "퇴직연금㈜",
    });
    expect(r.success).toBe(false);
  });

  it("빈 이름 거부", () => {
    const r = signupStartSchema.safeParse({
      name: "",
      phone: "01012345678",
      employer: "퇴직연금㈜",
    });
    expect(r.success).toBe(false);
  });
});

describe("signupCompleteSchema", () => {
  it("6자리 숫자 코드 통과", () => {
    expect(signupCompleteSchema.safeParse({ code: "123456" }).success).toBe(
      true,
    );
  });

  it("6자리 아닌 코드 거부", () => {
    expect(signupCompleteSchema.safeParse({ code: "12ab" }).success).toBe(
      false,
    );
  });
});
