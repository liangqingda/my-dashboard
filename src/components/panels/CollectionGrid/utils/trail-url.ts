/**
 * 「打开到某一层」的页面地址：给路由与层级键链，拼出 `?path=…` 那一串。
 *
 * 与 `useTrailWithUrl` 写回地址栏时用的是同一套参数名与编码（`utils/route-query` 的最小编码），
 * 空链就是页面本身的根层。页面之外的地方（程序坞页段头那条路径）靠它给出能点进去的落点。
 */

import { buildQueryUrl, encodeTrailKeys } from '@/utils/route-query';

import { TRAIL_QUERY_PARAM } from '../constants';

export const trailUrlOf = (
  pathname: string,
  keys: readonly string[],
): string =>
  keys.length === 0
    ? pathname
    : buildQueryUrl(
        pathname,
        '',
        TRAIL_QUERY_PARAM,
        encodeTrailKeys(keys),
      );
