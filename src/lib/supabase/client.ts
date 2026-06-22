import { createBrowserClient as createSSRBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/supabase";

// 브라우저(클라이언트 컴포넌트)용 Supabase 클라이언트
// NEXT_PUBLIC_* 환경변수는 클라이언트에 노출되며 RLS로 보호된다.
export function createBrowserClient() {
  return createSSRBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
