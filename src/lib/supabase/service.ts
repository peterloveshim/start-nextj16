import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/supabase";

// 관리자(service_role) 클라이언트 — RLS 우회. 서버 전용. 절대 클라이언트 번들 노출 금지.
// 가입 INSERT 처럼 '인증 전 권한 작업'에만 사용한다(CLAUDE.md: 관리자 작업은 service_role).
export function createServiceClient(): SupabaseClient<Database> {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
