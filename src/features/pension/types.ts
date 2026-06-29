// 퇴직연금 도메인 타입
// 타입을 먼저 설계하고 구현한다 (타입 우선).

/** 퇴직연금 제도 유형 */
export type PensionType = "DB" | "DC" | "IRP";

/** 운용상품 카테고리 */
export type ProductCategory = "예금" | "펀드" | "ETF" | "보험" | "현금성";

/** 가입자 */
export type Subscriber = {
  id: string;
  name: string;
  /** 사업장(회사) */
  employer: string;
};

/** 운용상품 보유 내역 (DC/IRP에서 가입자가 직접 운용) */
export type Holding = {
  id: string;
  name: string;
  category: ProductCategory;
  /** 매입원금 (원) */
  principal: number;
  /** 평가금액 (원) */
  evaluation: number;
  /** 운용 비중 (%) */
  weight: number;
};

/** 퇴직연금 계좌 */
export type PensionAccount = {
  id: string;
  subscriberId: string;
  type: PensionType;
  /** 운용 금융기관 */
  institution: string;
  accountNumber: string;
  /** 적립금 = 평가금액 합계 (원) */
  reserve: number;
  /** 납입원금 누계 (원) */
  principal: number;
  /** 가입일 (ISO 8601) */
  openedAt: string;
  /** 보유 운용상품. DB형은 빈 배열 (사용자가 직접 운용하지 않음) */
  holdings: Holding[];
};

/** Server Action 반환 통일 형식(한국어 메시지). useActionState 의 state 로 쓰인다. */
export type ActionState = { ok: boolean; message?: string };
