import { z } from "zod";

// 로그인 제공자 선택 검증. 현재는 'pass' 가상 제공자 하나.
export const loginSchema = z.object({
  provider: z.enum(["pass"]).default("pass"),
});

// 가입 1단계: 기본 정보 + 휴대폰.
export const signupStartSchema = z.object({
  name: z.string().trim().min(1, "이름을 입력하세요."),
  phone: z
    .string()
    .trim()
    .regex(/^010\d{8}$/, "휴대폰 번호는 010 으로 시작하는 11자리입니다."),
  employer: z.string().trim().min(1, "회사명을 입력하세요."),
});

// 가입 2단계: 인증번호(6자리). 실명확인 채널은 액션에서 별도 검증.
export const signupCompleteSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "인증번호 6자리를 입력하세요."),
});

export type SignupStartInput = z.infer<typeof signupStartSchema>;
