<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# 프로젝트 아키텍처 (필수 준수)

이 프로젝트는 **Feature 기반(Feature-First)** 구조를 채택한다. 전역 CLAUDE.md의 layer-first 기본보다 **이 규칙이 우선**한다.

- **소스 루트는 `src/`** 다. 모든 애플리케이션 코드(`src/app`, `src/features`, `src/lib`, `src/types`)는 `src/` 아래에 둔다. 설정 파일과 `public/`·`docs/` 는 루트에 둔다.
- 도메인 코드는 `src/features/<domain>/`에 응집한다 (`queries.ts`·`actions.ts`·`schema.ts`·`calc.ts`·`types.ts`·`components/`·`index.ts`).
- 의존 방향은 **단방향**: `src/lib`·`src/types`(shared) → `src/features` → `src/app`. 역방향 금지.
- `@/*` 별칭은 `src/`를 가리킨다(`@/features/...`, `@/lib/...`).
- 외부는 feature를 **공개 API 배럴**(`@/features/<domain>`)로만 import. 내부 경로 직접 참조 금지.
- `app/`은 라우팅·조립만. 비즈니스 로직 금지.

전체 규칙·근거는 **`docs/ARCHITECTURE.md`** 를 따른다(신규 코드 작성 전 반드시 확인).
