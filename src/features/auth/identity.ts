import "server-only";

import { generateCi, generateDi } from "@/features/mock-idp";

import { MOCK_CI_NATIONAL_KEY, RP_SERVICE_CODE } from "./constants";

// Mock 본인확인기관. 휴대폰 인증번호 발급/검증은 in-memory(외부기관 내부 데이터라 가상).
// 프로세스 재시작 시 리셋. auth↔mock-idp 는 feature 레벨에서 의도적 양방향이지만
// 모듈 그래프는 무순환(constants 와 ci 가 서로를 import 하지 않음). 배럴 경유 import 유지.

type PhoneCodeRecord = { code: string; used: boolean };
const phoneCodes = new Map<string, PhoneCodeRecord>();

// 6자리 인증번호 발급(SMS 시뮬). 학습 가시성을 위해 호출자에게 코드를 그대로 돌려준다.
export function issuePhoneCode(phone: string): string {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  phoneCodes.set(phone, { code, used: false });
  return code;
}

// 아직 검증되지 않은 발급 코드(가입 화면에 '개발용'으로 노출). 없으면 undefined.
export function getPendingPhoneCode(phone: string): string | undefined {
  const rec = phoneCodes.get(phone);
  return rec && !rec.used ? rec.code : undefined;
}

// 인증번호 검증(단일사용). 일치+미사용이면 소비 후 true.
export function verifyPhoneCode(phone: string, code: string): boolean {
  const rec = phoneCodes.get(phone);
  if (!rec || rec.used) return false;
  if (rec.code !== code) return false;
  rec.used = true;
  return true;
}

// 본인확인 통과 후 연계정보(CI/DI) 발급. ci.ts(mock-idp)에 국가키/서비스코드를 주입한다.
export function issueIdentityCredentials(identity: {
  name: string;
  phone: string;
}): { ci: string; di: string } {
  const ci = generateCi(identity, MOCK_CI_NATIONAL_KEY);
  const di = generateDi(ci, RP_SERVICE_CODE);
  return { ci, di };
}
