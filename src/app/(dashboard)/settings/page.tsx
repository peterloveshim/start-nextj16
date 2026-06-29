import { Suspense } from "react";

import { getSubscriber, SubscriberEditForm } from "@/features/pension";

// 가입자 정보 수정 페이지. 조립만 — 폼 로직은 SubscriberEditForm(feature).
// cacheComponents: getSubscriber 는 캐시된 조회라 셸에 포함, 폼은 client island.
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

// 캐시된 가입자 정보를 읽어 폼 기본값으로 전달.
async function SettingsForm(): Promise<React.ReactElement> {
  const subscriber = await getSubscriber();
  return (
    <SubscriberEditForm
      defaultName={subscriber.name}
      defaultEmployer={subscriber.employer}
    />
  );
}
