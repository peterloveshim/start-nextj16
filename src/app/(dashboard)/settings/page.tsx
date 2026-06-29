import { Suspense } from "react";

import { redirect } from "next/navigation";

import { getSession } from "@/features/auth";
import { getSubscriberById, SubscriberEditForm } from "@/features/pension";

// 가입자 정보 수정 페이지. 조립만 — 폼 로직은 SubscriberEditForm(feature).
// cacheComponents: getSubscriberById 는 캐시된 조회라 셸에 포함, 폼은 client island.
export default function SettingsPage(): React.ReactElement {
  return (
    <div className="flex max-w-md flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">내 정보 수정</h1>
      <Suspense fallback={<p className="text-sm text-black/60">불러오는 중…</p>}>
        <SettingsForm />
      </Suspense>
    </div>
  );
}

// 세션에서 subscriberId 를 읽어 본인 가입자 정보만 조회, 폼 기본값으로 전달.
async function SettingsForm(): Promise<React.ReactElement> {
  const session = await getSession();
  if (!session) redirect("/login");
  const subscriber = await getSubscriberById(session.sub);
  if (!subscriber) redirect("/login");
  return (
    <SubscriberEditForm
      defaultName={subscriber.name}
      defaultEmployer={subscriber.employer}
    />
  );
}
