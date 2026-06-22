import { getUserinfo } from "@/features/mock-idp";

import type { NextRequest } from "next/server";

// access token(Bearer)으로 신원(CI) 반환.
export async function GET(request: NextRequest): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const info = token ? getUserinfo(token) : undefined;
  if (!info) {
    return Response.json({ error: "유효하지 않은 토큰입니다." }, { status: 401 });
  }
  return Response.json({ data: info });
}
