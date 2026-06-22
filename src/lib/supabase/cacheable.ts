import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/supabase";

// `use cache` 안에서 쓸 수 있는 캐시 가능한 Supabase 클라이언트.
//
// 왜 별도 클라이언트인가:
// - `lib/supabase/server.ts`의 createServerClient 는 `next/headers`의 cookies()에 의존한다.
//   cookies()는 요청별(request-scoped) 런타임 API라서 `use cache` 스코프 안에서 호출하면
//   Next.js 16이 즉시 에러를 던진다(cached scope는 요청과 독립적이어야 하므로).
// - Phase 2의 조회는 RLS 임시 정책(using(true))에 따른 익명(anon) 읽기라서
//   세션 쿠키가 결과에 전혀 영향을 주지 않는다 = 요청과 독립적이다.
//   따라서 쿠키를 바인딩하지 않는 클라이언트를 만들어 캐시 경로로 분리한다.
//
// ⚠️ Phase 4(인증) 이후 "본인 계좌만" 조회는 쿠키/세션에 의존하므로
//    이 클라이언트로 캐시하면 안 된다. 그때는 사용자 식별자를 인자로 넘겨
//    캐시 키에 포함시키거나, 캐시 대상에서 제외해야 한다.
export function createCacheableClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        // 세션을 디스크/스토리지에 보존하지 않는다(서버·캐시 환경에서 불필요·부적절).
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}
