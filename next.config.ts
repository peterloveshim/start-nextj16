import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components 활성화 (Next.js 16).
  // - `use cache` / cacheLife / cacheTag 디렉티브를 켠다.
  // - 동시에 PPR(Partial Prerendering)이 App Router 기본 동작이 된다
  //   (구 experimental.ppr / experimental_ppr 는 제거됨).
  // - 렌더링이 "기본 동적"으로 바뀐다: 캐시하지 않은 런타임 데이터 접근
  //   (cookies/searchParams/params/uncached fetch)은 <Suspense>로 감싸지 않으면
  //   build 프리렌더 단계에서 에러가 난다. → 정적 셸 + 동적 스트리밍 구조를 강제한다.
  cacheComponents: true,
};

export default nextConfig;
