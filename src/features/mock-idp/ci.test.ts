import { describe, expect, it } from "vitest";

import { generateCi, generateDi } from "./ci";

const KEY = "TEST-NATIONAL-KEY";
const person = { name: "김퇴직", phone: "01012345678" };

describe("generateCi", () => {
  it("같은 사람·같은 키는 항상 동일한 CI (결정적)", () => {
    expect(generateCi(person, KEY)).toBe(generateCi(person, KEY));
  });

  it("휴대폰이 다르면 CI 가 다르다", () => {
    const other = generateCi({ name: "김퇴직", phone: "01099998888" }, KEY);
    expect(generateCi(person, KEY)).not.toBe(other);
  });

  it("CI- 접두로 시작한다", () => {
    expect(generateCi(person, KEY).startsWith("CI-")).toBe(true);
  });
});

describe("generateDi", () => {
  it("같은 CI·같은 서비스코드는 동일한 DI (결정적)", () => {
    const ci = generateCi(person, KEY);
    expect(generateDi(ci, "svc-A")).toBe(generateDi(ci, "svc-A"));
  });

  it("같은 CI 라도 서비스코드가 다르면 DI 가 다르다 (상호 추적 방지)", () => {
    const ci = generateCi(person, KEY);
    expect(generateDi(ci, "svc-A")).not.toBe(generateDi(ci, "svc-B"));
  });

  it("DI- 접두로 시작한다", () => {
    const ci = generateCi(person, KEY);
    expect(generateDi(ci, "svc-A").startsWith("DI-")).toBe(true);
  });
});
