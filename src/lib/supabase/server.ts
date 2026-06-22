import { createServerClient as createSSRServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/types/supabase";

// 서버 컴포넌트 / Server Action / Route Handler 용 Supabase 클라이언트
// Next.js 16부터 cookies()는 비동기이므로 이 팩토리도 async 이다.
export async function createServerClient() {
  const cookieStore = await cookies();

  return createSSRServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Component 에서는 쿠키 set 이 불가하다.
            // 세션 갱신은 Phase 4 에서 proxy.ts(구 middleware)로 처리한다.
          }
        },
      },
    },
  );
}
