/**
 * 页面路径 / 打开条目与 URL query 的互转。
 *
 * 本地文件页的下钻层级、所在目录与列表筛选条件都提现到地址栏：
 * 刷新、复制链接、新标签页打开都能回到同一位置。
 *
 * 编码口径是**最小编码**：只转义会截断参数或改变语义的字符（`% & = # ? + ,` 与空白、控制字符），
 * 斜杠、冒号、星号、中文一律原样保留。整段 `encodeURIComponent`（`URLSearchParams` 就是这么做的）
 * 会把 `/` 写成 `%2F`、`:` 写成 `%3A`，一个路径凭空长三成且不可读，而这些字符本来就能直接放在 query 里。
 *
 * 因此组装地址一律走本模块的手工拼装，不用 `URLSearchParams.toString()`：它会把所有字符都转义，
 * 连带把别的参数也重编一遍。读的时候也取 URL 上的原值（`readRawQueryParam`）自己解一次码，
 * 避免「先被 `searchParams.get` 解一遍、再被本模块解一遍」。
 *
 * 本模块只做中性的编解码与读写，不认任何业务页面的名词。
 */

/** 空段在键链里的占位：分类 / 组键允许为空（未分类），不能把空串当缺省 */
const EMPTY_SEGMENT = '-';

/** query 值里必须转义的字符：会截断参数、改变语义，或把编码后的值再解一遍出错 */
const UNSAFE_CHARS = new Set(['%', '&', '=', '#', '?', '+', ',']);

/** 空格、控制字符（含 DEL）一律转义，避免尾随空白被解析器吃掉 */
const isUnsafeChar = (char: string): boolean => {
  const code = char.codePointAt(0) ?? 0;

  return UNSAFE_CHARS.has(char) || code <= 0x20 || code === 0x7f;
};

/** 值编码：逐码点看，只有危险字符转义，其余（含 `/` `:` `*` 与中文）原样保留 */
export const encodeQueryValue = (value: string): string =>
  [...value]
    .map((char) => (isUnsafeChar(char) ? encodeURIComponent(char) : char))
    .join('');

/** 值解码：手工改坏的链接（非法转义）回落原文，不让整页抛错 */
export const decodeQueryValue = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/** 切出 `key=value` 两段：值里不会出现裸 `=`（键值都按本模块编码） */
const splitPair = (pair: string): { key: string; value: string } => {
  const index = pair.indexOf('=');

  return index === -1
    ? { key: pair, value: '' }
    : { key: pair.slice(0, index), value: pair.slice(index + 1) };
};

/** query 串切成参数对：值保留 URL 上原来的写法，不在这里解码 */
const pairsOf = (search: string): string[] => {
  const query = search.startsWith('?') ? search.slice(1) : search;

  return query === '' ? [] : query.split('&').filter(Boolean);
};

/** 读一个参数的原值（仍是 URL 上的写法，未解码）；没有该参数返回 null */
export const readRawQueryParam = (
  search: string,
  param: string,
): string | null => {
  const found = pairsOf(search).find(
    (pair) => decodeQueryValue(splitPair(pair).key) === param,
  );

  return found === undefined ? null : splitPair(found).value;
};

/**
 * 把一串键链还原成分段键；空串 / 坏值回落空链。
 *
 * 先整串解一次码再按裸 `,` 分段：写地址栏时 `buildQueryUrl` 会把分隔符 `,`
 * 一并编成 `%2C`，先切再解会把整段链并成一个键。链上的键本身不能含裸 `,`
 * （分类键 / 目录键都是 slug 或目录名，不含逗号）。
 */
export const decodeTrailKeys = (raw: string | null): string[] => {
  if (raw === null || raw === '') {
    return [];
  }

  return decodeQueryValue(raw)
    .split(',')
    .map((segment) => (segment === EMPTY_SEGMENT ? '' : segment));
};

/**
 * 把分段键链编成待拼进 query 的一串；空链返回空串（不写该参数）。
 * 这里只按 `,` 分段、空段用 `-` 占位，**不预编码**：危险字符留给
 * `buildQueryUrl` 的那一次最小编码统一转义，预编码会让 `%` 被再编一次。
 */
export const encodeTrailKeys = (keys: readonly string[]): string =>
  keys.map((key) => (key === '' ? EMPTY_SEGMENT : key)).join(',');

/**
 * 按当前 query 组装下一次要写入的地址：只改指定的一个参数，其余参数按 URL 上原来的写法原样保留。
 * 传空值时把该参数从 query 里摘掉（而不是写一个空串）。
 */
export const buildQueryUrl = (
  pathname: string,
  search: string,
  param: string,
  value: string,
): string => {
  const kept = pairsOf(search).filter(
    (pair) => decodeQueryValue(splitPair(pair).key) !== param,
  );
  const pairs =
    value === '' ? kept : [...kept, `${param}=${encodeQueryValue(value)}`];

  return pairs.length === 0 ? pathname : `${pathname}?${pairs.join('&')}`;
};
