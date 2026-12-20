/**
 * 页面路径 / 打开条目与 URL query 的互转。
 *
 * 本地文件页的下钻层级（分类组 → 分类）、所在目录与打开的记录都提现到地址栏：
 * 刷新、复制链接、新标签页打开都能回到同一位置。
 *
 * 键链（`path` / 分类多选）只转义分段有歧义的 `,` 与 `%`，中文、空格、冒号原样留着，
 * 由 `URLSearchParams` 在进地址栏时统一编一次码：**不要**预编码，否则 `%` 会被再编一次，
 * 一个汉字从 9 个字符涨到 18 个，链接凭空长一倍。
 *
 * 本模块只做中性的编解码与读写，不认任何业务页面的名词。
 */

/** 空段在键链里的占位：分类 / 组键允许为空（未分类），不能把空串当缺省 */
const EMPTY_SEGMENT = '-';

/** 解码单段；手工改坏的链接（非法转义）回落原段，不让整页抛错 */
const decodeSegment = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/** 把一串已编码的键链还原成分段键；空串 / 坏值回落空链 */
export const decodeTrailKeys = (raw: string | null): string[] => {
  if (raw === null || raw === '') {
    return [];
  }

  return raw.split(',').flatMap((segment) => {
    const decoded = decodeSegment(segment);

    return decoded === EMPTY_SEGMENT ? [''] : [decoded];
  });
};

/** 键链里只有分隔符与转义起点会破坏分段：`,` 与 `%`，其余原样留给 `URLSearchParams` */
const escapeSegment = (segment: string): string =>
  segment.replace(/%/g, '%25').replace(/,/g, '%2C');

/** 把分段键链编码成可放进 query 的一串；空链返回空串（不写该参数） */
export const encodeTrailKeys = (keys: readonly string[]): string =>
  keys
    .map((key) => (key === '' ? EMPTY_SEGMENT : escapeSegment(key)))
    .join(',');

/**
 * 在一份 query 上只改指定的一个参数：传空值把该参数摘掉，其余参数原样保留。
 * 返回新的一份，调用方可以直接交给 `setSearchParams` 的函数式更新。
 */
export const withQueryParam = (
  params: URLSearchParams,
  param: string,
  value: string,
): URLSearchParams => {
  const next = new URLSearchParams(params);

  if (value === '') {
    next.delete(param);
  } else {
    next.set(param, value);
  }

  return next;
};

/**
 * 按当前 query 组装下一次要写入的地址：只改指定的一个参数，其余参数保留。
 * 传空值时把该参数从 query 里摘掉（而不是写一个空串）。
 */
export const buildQueryUrl = (
  pathname: string,
  search: string,
  param: string,
  value: string,
): string => {
  const query = withQueryParam(new URLSearchParams(search), param, value).toString();

  return query === '' ? pathname : `${pathname}?${query}`;
};
