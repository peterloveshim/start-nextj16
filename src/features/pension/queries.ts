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

/** 가입자 단건 조회(본인). subscriberId 가 캐시 키에 포함되어 사용자별 분리. */
export async function getSubscriberById(
  subscriberId: string,
): Promise<Subscriber | undefined> {
  "use cache";
  cacheLife("hours");
  cacheTag("subscriber", `subscriber-${subscriberId}`);

  const supabase = createCacheableClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, employer")
    .eq("id", subscriberId)
    .maybeSingle();

  if (error) throw new Error(`가입자 조회 실패: ${error.message}`);
  if (!data) return undefined;
  return { id: data.id, name: data.name, employer: data.employer };
}

/** 본인 계좌 조회(subscriberId 로 필터). 선택적으로 제도 유형. */
export async function getAccounts(
  subscriberId: string,
  type?: PensionType,
): Promise<PensionAccount[]> {
  "use cache";
  cacheLife("hours");
  // subscriberId 를 캐시 태그에 포함 → 사용자별 캐시 분리.
  cacheTag("accounts", `accounts-${subscriberId}`);

  const supabase = createCacheableClient();
  let query = supabase
    .from("pension_accounts")
    .select(ACCOUNT_SELECT)
    .eq("subscriber_id", subscriberId)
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
