import { revalidateTag } from "next/cache";

import type { NextRequest } from "next/server";

// 캐시 무효화 데모용 Route Handler.
// 예) GET /api/revalidate?tag=accounts
//
// 학습 포인트(무효화 두 갈래):
// - revalidateTag(tag, 'max'): 태그를 stale 로 표시 → 다음 방문 때 stale-while-revalidate.
//   (즉시 전체를 다시 만들지 않음. 해당 태그를 쓰는 페이지를 다음에 볼 때 갱신)
// - updateTag(tag): Server Action 에서 read-your-own-writes(쓰고 바로 최신 읽기)용. → Phase 3 에서 다룸.
//
// revalidateTag 는 2-인자 시그니처가 정식이다. 1-인자 형태는 deprecated.
const ALLOWED_TAGS = new Set(["accounts", "subscriber"]);

export async function GET(request: NextRequest): Promise<Response> {
  const tag = request.nextUrl.searchParams.get("tag");

  if (!tag) {
    return Response.json(
      { error: "무효화할 tag 쿼리 파라미터가 필요합니다." },
      { status: 400 },
    );
  }

  if (!ALLOWED_TAGS.has(tag)) {
    return Response.json(
      { error: `허용되지 않은 tag 입니다: ${tag}` },
      { status: 400 },
    );
  }

  // stale-while-revalidate 의미로 무효화
  revalidateTag(tag, "max");

  return Response.json({ data: { revalidated: true, tag } });
}
