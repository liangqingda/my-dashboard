/**
 * 判断值是不是普通对象：数组与 `null` 都不算。
 *
 * 回包解析、存储解码、形状归一化都要先过这一道，全站只留这一份实现；
 * 各处再抄一遍 `typeof === 'object' && !== null` 会出现「有的地方把数组当对象」的偏差。
 */
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
