import { z } from "zod";

// 로그인 제공자 선택 검증. 현재는 'pass' 가상 제공자 하나.
export const loginSchema = z.object({
  provider: z.enum(["pass"]).default("pass"),
});
