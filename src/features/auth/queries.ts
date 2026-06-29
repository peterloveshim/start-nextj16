import "server-only";

import { createServerClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

// CI → subscriber 조회. 인증 경계라 캐시하지 않는다(요청별 세션 의존).
export async function getSubscriberByCi(
  ci: string,
): Promise<{ id: string; name: string; role: "member" | "admin" } | undefined> {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, role")
    .eq("ci", ci)
    .maybeSingle();

  if (error) throw new Error(`가입자 조회 실패: ${error.message}`);
  if (!data) return undefined;
  return { id: data.id, name: data.name, role: data.role as "member" | "admin" };
}

// DI 로 기존 가입자 조회(서비스 내 중복가입 차단용). 관리자 권한으로 조회.
export async function findSubscriberByDi(
  di: string,
): Promise<{ id: string } | undefined> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id")
    .eq("di", di)
    .maybeSingle();

  if (error) throw new Error(`중복가입 확인 실패: ${error.message}`);
  return data ? { id: data.id } : undefined;
}

// 신규 가입자 INSERT(관리자 권한 — service_role, RLS 우회). 서버 전용.
export async function insertSubscriber(input: {
  name: string;
  employer: string;
  ci: string;
  di: string;
}): Promise<{ id: string; name: string }> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("subscribers")
    .insert({
      name: input.name,
      employer: input.employer,
      ci: input.ci,
      di: input.di,
    })
    .select("id, name")
    .single();

  if (error) throw new Error(`가입자 등록 실패: ${error.message}`);
  return { id: data.id, name: data.name };
}
