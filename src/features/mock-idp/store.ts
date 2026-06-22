import { MOCK_CI } from "@/features/auth/constants";

// Mock IdP 내부 가상 스토어 (in-memory). "외부기관 내부 데이터라 가상" 원칙.
// 프로세스 재시작 시 리셋된다. proxy 에서는 절대 import 하지 않는다(공유 전역 의존 금지).

export type CodeRecord = {
  ci: string;
  nonce: string;
  clientId: string;
  redirectUri: string;
  expiresAt: number;
  used: boolean;
};

const CODE_TTL_MS = 5 * 60_000;

const codes = new Map<string, CodeRecord>();
const accessTokens = new Map<string, string>(); // access_token → ci

// 인가코드 발급. now 는 테스트 주입용(기본 현재시각).
export function issueCode(
  input: { ci: string; nonce: string; clientId: string; redirectUri: string },
  now: number = Date.now(),
): string {
  const code = crypto.randomUUID();
  codes.set(code, { ...input, expiresAt: now + CODE_TTL_MS, used: false });
  return code;
}

// 인가코드 소비(단일사용 + 만료 검사). 성공 시 레코드, 실패 시 undefined.
export function consumeCode(
  code: string,
  now: number = Date.now(),
): CodeRecord | undefined {
  const rec = codes.get(code);
  if (!rec) return undefined;
  if (rec.used) return undefined;
  if (now > rec.expiresAt) return undefined;
  rec.used = true;
  return rec;
}

export function putAccessToken(ci: string): string {
  const token = crypto.randomUUID();
  accessTokens.set(token, ci);
  return token;
}

export function getCiByAccessToken(token: string): string | undefined {
  return accessTokens.get(token);
}

// Mock 간편인증 제공자가 인증해 주는 단일 가상 사용자.
export const MOCK_IDP_USER = {
  id: "idp-user-001",
  ci: MOCK_CI,
  name: "김퇴직",
} as const;
