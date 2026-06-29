import { Suspense } from "react";

import { MOCK_IDP_USERS } from "@/features/mock-idp";

// Mock 간편인증 IdP 승인 화면. cacheComponents 전역 활성이므로
// searchParams 접근부는 <Suspense> 안쪽 async 자식으로 분리한다.
export default function IdpAuthorizePage(props: PageProps<"/idp/authorize">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6">
      <h1 className="text-xl font-semibold">PASS 간편인증 (가상)</h1>
      <Suspense fallback={<p className="text-sm text-black/60">불러오는 중…</p>}>
        <ApproveForm searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

type ApproveFormProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

async function ApproveForm({ searchParams }: ApproveFormProps): Promise<React.ReactElement> {
  const sp = await searchParams;
  const get = (k: string): string =>
    typeof sp[k] === "string" ? (sp[k] as string) : "";

  return (
    <form action="/idp/approve" method="post" className="flex flex-col gap-4">
      {/* RP 가 보낸 OIDC 파라미터를 그대로 approve 로 전달 */}
      {["client_id", "redirect_uri", "state", "nonce", "provider"].map((k) => (
        <input key={k} type="hidden" name={k} value={get(k)} />
      ))}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">인증할 사용자 (가상)</legend>
        {MOCK_IDP_USERS.map((u, i) => (
          <label key={u.id} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="user"
              value={u.id}
              defaultChecked={i === 0}
            />
            {u.name}
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-black/70 dark:text-white/70">
        앱 푸시 알림을 확인하고 생체/PIN 으로 본인 인증을 시뮬레이션합니다.
      </p>
      <button
        type="submit"
        className="rounded-lg bg-foreground py-3 text-background"
      >
        인증하고 동의
      </button>
    </form>
  );
}
