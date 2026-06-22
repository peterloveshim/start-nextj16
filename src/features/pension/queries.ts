import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { createCacheableClient } from "@/lib/supabase/cacheable";

import type { Holding, PensionAccount, PensionType, Subscriber } from "./types";

// Phase 2: Supabase 로 실제 조회 + Next.js 16 캐싱(`use cache`).
// - 서버 전용(server-only): 브라우저 번들에 섞이면 빌드 에러로 막는다.
// - 중첩 select 로 계좌+보유상품을 한 번에 조회(N+1 방지).
// - DB는 snake_case, 도메인 타입은 camelCase 이므로 경계에서 명시적으로 매핑한다.
//
// 캐싱 설계:
// - 각 조회 함수에 `'use cache'` 를 붙여 반환값을 캐시한다.
//   → cacheComponents(next.config) 가 켜져 있어야 동작한다.
// - 쿠키 비의존 클라이언트(createCacheableClient)를 쓴다. cookies()는 cached scope 에서 호출 불가.
// - cacheLife('hours'): 적립금·평가액은 하루에도 여러 번 갱신될 수 있는 데이터.
// - cacheTag(...): Server Action/Route Handler 에서 revalidateTag 로 콕 집어 무효화하기 위함.
//
// 캐시 키: 함수 위치 해시 + 직렬화된 인자. 따라서 getAccounts('DC') 와 getAccounts() 는 별도 엔트리.

// 계좌 + 중첩 보유상품 조회용 컬럼 (필요한 필드만 명시).
// `as const` 로 문자열 리터럴 타입을 유지해야 supabase-js 가 결과 타입을 추론한다.
const ACCOUNT_SELECT =
  "id, subscriber_id, type, institution, account_number, reserve, principal, opened_at, holdings (id, name, category, principal, evaluation, weight)" as const;

// 중첩 select 결과의 행 형태 (snake_case)
type HoldingRow = {
  id: string;
  name: string;
  category: Holding["category"];
  principal: number;
  evaluation: number;
  weight: number;
};

type AccountRow = {
  id: string;
  subscriber_id: string;
  type: PensionType;
  institution: string;
  account_number: string;
  reserve: number;
  principal: number;
  opened_at: string;
  holdings: HoldingRow[];
};

// snake_case row → camelCase 도메인 타입 매핑
function toHolding(row: HoldingRow): Holding {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    principal: row.principal,
    evaluation: row.evaluation,
    weight: row.weight,
  };
}

function toAccount(row: AccountRow): PensionAccount {
  return {
    id: row.id,
    subscriberId: row.subscriber_id,
    type: row.type,
    institution: row.institution,
    accountNumber: row.account_number,
    reserve: row.reserve,
    principal: row.principal,
    openedAt: row.opened_at,
    holdings: row.holdings.map(toHolding),
  };
}

/** 가입자 정보 조회 (Phase 4에서 auth.uid() 기준으로 본인만 조회하도록 교체) */
export async function getSubscriber(): Promise<Subscriber> {
  "use cache";
  cacheLife("hours");
  cacheTag("subscriber");

  const supabase = createCacheableClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, employer")
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`가입자 조회 실패: ${error.message}`);
  if (!data) throw new Error("가입자를 찾을 수 없습니다.");

  return { id: data.id, name: data.name, employer: data.employer };
}

/** 전체 계좌 조회 (선택적으로 제도 유형으로 필터) — 보유상품 중첩 포함 */
export async function getAccounts(
  type?: PensionType,
): Promise<PensionAccount[]> {
  "use cache";
  cacheLife("hours");
  // 목록 전체를 'accounts' 태그로 묶는다. 보유상품/계좌 변경 시 이 태그만 무효화하면 된다.
  cacheTag("accounts");

  const supabase = createCacheableClient();
  let query = supabase
    .from("pension_accounts")
    .select(ACCOUNT_SELECT)
    .order("opened_at", { ascending: true })
    // 중첩 보유상품은 비중 큰 순서로 — UI 출력 순서를 결정적으로
    .order("weight", { ascending: false, referencedTable: "holdings" });

  if (type) query = query.eq("type", type);

  const { data, error } = await query;

  if (error) throw new Error(`계좌 조회 실패: ${error.message}`);

  return data.map(toAccount);
}

/** 계좌 ID로 단건 조회 — 없으면 undefined */
export async function getAccountById(
  accountId: string,
): Promise<PensionAccount | undefined> {
  "use cache";
  // accountId 별로 캐시 키가 갈리므로, 개별 계좌 태그도 함께 단다.
  cacheTag("accounts", `account-${accountId}`);

  const supabase = createCacheableClient();
  const { data, error } = await supabase
    .from("pension_accounts")
    .select(ACCOUNT_SELECT)
    .eq("id", accountId)
    .order("weight", { ascending: false, referencedTable: "holdings" })
    .maybeSingle();

  if (error) throw new Error(`계좌 조회 실패: ${error.message}`);

  if (!data) {
    // 존재하지 않는 id: 곧 생길 수도 있으니 짧게만 캐시(문서의 conditional cacheLife 패턴).
    // notFound() 는 여기(cached scope)가 아니라 호출하는 페이지에서 처리한다.
    cacheLife("minutes");
    return undefined;
  }

  cacheLife("hours");
  return toAccount(data);
}
