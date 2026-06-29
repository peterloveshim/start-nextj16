import { z } from "zod";

// 가입자 정보 수정 입력. 클라(RHF resolver)와 서버 액션이 같은 스키마를 공유한다.
export const updateSubscriberSchema = z.object({
  name: z.string().trim().min(1, "이름을 입력하세요."),
  employer: z.string().trim().min(1, "회사명을 입력하세요."),
});

// 운용상품 비중 변경 입력. 비중 합이 정확히 100% 여야 한다.
export const updateWeightsSchema = z
  .object({
    accountId: z.string().min(1),
    weights: z
      .array(
        z.object({
          holdingId: z.string().min(1),
          weight: z.number().int().min(0).max(100),
        }),
      )
      .min(1),
  })
  .refine(
    (data) => data.weights.reduce((sum, w) => sum + w.weight, 0) === 100,
    { message: "비중의 합은 100% 여야 합니다.", path: ["weights"] },
  );

export type UpdateSubscriberInput = z.infer<typeof updateSubscriberSchema>;
export type UpdateWeightsInput = z.infer<typeof updateWeightsSchema>;
