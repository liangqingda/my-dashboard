/**
 * 判断解析后的 JSON 是不是普通对象：数组与 `null` 都不算。
 *
 * 中间件各模块读回执前都要先过这一道，这里只留一份；判据与前端
 * `src/utils/is-object.ts` 相同，但服务端不引 `src`，两边各自独立。
 */
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
