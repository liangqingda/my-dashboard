/**
 * 单元测试用的 `@/` 别名解析器。
 *
 * `pnpm test` 直接用 Node 跑 `tests/unit/*.test.mts`，而 Node 的 ESM 解析不认
 * tsconfig 的 `paths`：被测模块一旦 `import ... from '@/utils/…'` 就会报
 * `ERR_MODULE_NOT_FOUND`。这里只把 `@/` 映射回 `src/`（补齐 `.ts` / `.tsx` 与目录
 * 入口），其余说明符交给 Node 自己解析，不改变应用的构建行为。
 */

import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC_DIR = fileURLToPath(new URL('../../src/', import.meta.url));

/** `@/x` 依次尝试：原样、`.ts`、`.tsx`、目录下的 index —— 与 Vite 的解析顺序一致 */
const toCandidates = (base) => [
  base,
  `${base}.ts`,
  `${base}.tsx`,
  path.join(base, 'index.ts'),
  path.join(base, 'index.tsx'),
];

export async function resolve(specifier, context, nextResolve) {
  if (!specifier.startsWith('@/')) {
    return nextResolve(specifier, context);
  }

  const base = path.join(SRC_DIR, specifier.slice(2));
  const hit = toCandidates(base).find((candidate) => existsSync(candidate));

  if (hit === undefined) {
    return nextResolve(specifier, context);
  }

  return nextResolve(pathToFileURL(hit).href, context);
}