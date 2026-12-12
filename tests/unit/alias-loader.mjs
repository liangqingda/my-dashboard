/**
 * 单元测试用的模块解析器：`@/` 别名 + 无扩展名的相对导入。
 *
 * `pnpm test` 直接用 Node 跑 `tests/unit/*.test.mts`，而 Node 的 ESM 解析不认
 * tsconfig 的 `paths`，也不像 Vite 那样自动补 `.ts` / `.tsx` / `index`：
 * 被测模块一旦 `import ... from '@/utils/…'` 或 `from '../constants'` 就会报
 * `ERR_MODULE_NOT_FOUND`。这里只补这两条解析（候选顺序与 Vite 一致），
 * 其余说明符交给 Node 自己解析，不改变应用的构建行为。
 */

import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC_DIR = fileURLToPath(new URL('../../src/', import.meta.url));

/** `base` 依次尝试：原样、`.ts`、`.tsx`、目录下的 index —— 与 Vite 的解析顺序一致 */
const toCandidates = (base) => [
  base,
  `${base}.ts`,
  `${base}.tsx`,
  path.join(base, 'index.ts'),
  path.join(base, 'index.tsx'),
];

/** 相对导入：`./x` / `../x`；裸包名与 `node:` 一律不碰 */
const isRelative = (specifier) =>
  specifier.startsWith('./') || specifier.startsWith('../');

export async function resolve(specifier, context, nextResolve) {
  const aliased = specifier.startsWith('@/');
  const relative = isRelative(specifier);

  if (!aliased && !relative) {
    return nextResolve(specifier, context);
  }

  /** 相对导入没有父模块（入口）时交给 Node 报它自己的错 */
  if (relative && context.parentURL?.startsWith('file:') !== true) {
    return nextResolve(specifier, context);
  }

  const base = aliased
    ? path.join(SRC_DIR, specifier.slice(2))
    : fileURLToPath(new URL(specifier, context.parentURL));
  const hit = toCandidates(base).find((candidate) => existsSync(candidate));

  if (hit === undefined) {
    return nextResolve(specifier, context);
  }

  return nextResolve(pathToFileURL(hit).href, context);
}