/**
 * 列表筛选条件在地址栏 query 上的编解码。
 *
 * 筛选条件不落 localStorage：关键词、时间范围、分类、状态、类型都写进 query，
 * 刷新、复制链接、新标签页打开都回到同一份筛选。缺省档一律不写参数，
 * 地址栏只在用户真的收窄条件后才多出参数；分类这类键链沿用
 * `utils/route-query` 的逗号链口径（只转义分隔符，中文不预编码，空段用 `-` 占位）。
 */

import { decodeQueryValue, decodeTrailKeys, encodeTrailKeys } from './route-query';

/**
 * 各列表页共用的参数名：同一类条件在全站用同一个拼法。都压到一个字母——参数名每多一个
 * 字符，链接就长一截，而地址栏里真正占地方的是条件值。页面专属的档位（复习状态 `u`、
 * 类型 `k`、文件类型 `t`、知识库状态 `s`）留在各自 `constants.ts`。
 */
export const KEYWORD_PARAM = 'q';

export const CATEGORY_PARAM = 'c';

export const RANGE_PARAM = 'r';

export const DATE_PARAM = 'd';

/** 一个查询参数的编解码；`decode` 收到的是 URL 上的原值（未解码），null 表示地址栏上没有这个参数 */
export type QueryParamCodec<T> = {
  /** 从 query 原值还原条件；null 走缺省档 */
  decode: (raw: string | null) => T;
  /** 把条件编成 query 值；空串表示摘掉该参数（转义由 `buildQueryUrl` 统一做） */
  encode: (value: T) => string;
};

/**
 * 纯文本条件（关键词）的编解码：解一次码后原样交出去，写回时不预编码——
 * 预编码会让 `buildQueryUrl` 再编一次，链接凭空长一倍。
 */
export const QUERY_TEXT_CODEC: QueryParamCodec<string> = {
  decode: (raw) => (raw === null ? '' : decodeQueryValue(raw)),
  encode: (value) => value,
};

/**
 * 单选取值的编解码（时间范围、复习状态、学习状态这类固定档位）：
 * 不在 choices 里的值（手改坏的链接、改版后残留的旧档）回落缺省档；
 * 缺省档不写进 query。
 */
export const createChoiceParamCodec = <T extends string>(
  choices: readonly T[],
  fallback: T,
): QueryParamCodec<T> => ({
  decode: (raw) =>
    raw !== null && (choices as readonly string[]).includes(raw)
      ? (raw as T)
      : fallback,
  encode: (value) => (value === fallback ? '' : value),
});

/**
 * 分类多选里「一个都没勾」的占位值。
 *
 * 空参数本身表示「没写 = 全选」，不能再承担「勾了零项」——两者都要能表达：
 * 全选不写参数，一项都不勾写 `*`，否则刷新后「筛成空列表」会被悄悄还原成全部。
 */
export const NONE_SELECTED_PARAM = '*';

/**
 * 分类多选的编解码：`null` 是「地址栏上没这个参数」= 全选；数组是勾中的键
 * （空数组即一项都没勾）。
 */
export const CATEGORY_PARAM_CODEC: QueryParamCodec<string[] | null> = {
  decode: (raw) => {
    if (raw === null) {
      return null;
    }

    return raw === NONE_SELECTED_PARAM ? [] : decodeTrailKeys(raw);
  },
  encode: (value) => {
    if (value === null) {
      return '';
    }

    return value.length === 0 ? NONE_SELECTED_PARAM : encodeTrailKeys(value);
  },
};

/** 类型多选（缺省即不限，空数组就是全部）的编解码：没勾任何类型时不写参数 */
export const KEY_LIST_PARAM_CODEC: QueryParamCodec<string[]> = {
  decode: (raw) => (raw === null ? [] : decodeTrailKeys(raw)),
  encode: (value) => (value.length === 0 ? '' : encodeTrailKeys(value)),
};
