import type { PensionType } from "./types";

/** 제도 유형 한글 라벨 */
export const PENSION_TYPE_LABEL: Record<PensionType, string> = {
  DB: "확정급여형(DB)",
  DC: "확정기여형(DC)",
  IRP: "개인형 IRP",
};

/** 대시보드 필터에 노출할 제도 유형 순서 */
export const PENSION_TYPES: PensionType[] = ["DB", "DC", "IRP"];
