import { fileURLToPath } from "node:url";

import { configDefaults, defineConfig } from "vitest/config";

// tsconfig 의 paths 는 Vitest 로 전달되지 않으므로 alias 를 직접 지정한다.
// server-only 는 node 테스트에서 throw 하므로 빈 스텁으로 매핑한다.
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./test/stubs/server-only.ts", import.meta.url),
      ),
    },
  },
});
