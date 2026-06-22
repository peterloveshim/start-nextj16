import "server-only";

import { createServerClient } from "@/lib/supabase/server";

// CI → subscriber 조회. 인증 경계라 캐시하지 않는다(요청별 세션 의존).
export async function getSubscriberByCi(
  ci: string,
): Promise<{ id: string; name: string } | undefined> {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name")
    .eq("ci", ci)
    .maybeSingle();

  if (error) throw new Error(`가입자 조회 실패: ${error.message}`);
  if (!data) return undefined;
  return { id: data.id, name: data.name };
}
