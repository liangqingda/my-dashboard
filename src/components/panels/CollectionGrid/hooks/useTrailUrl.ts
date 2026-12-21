/**
 * 集合网格下钻层级与地址栏 query 的双向同步。
 *
 * 层级键链以 URL 为唯一持有处：初始挂载从 query 读层级，点开 / 回上一层 /
 * 点路径跳层都回写 query（push 历史栈，浏览器后退可逐层回退），浏览器前进
 * 后退时 query 变化又直接驱动层级重算。
 *
 * 编码口径见 `utils/route-query`：键链用逗号分隔、只转义危险字符，`/` 与中文原样保留；
 * 空段用 `-` 占位。写地址栏走手工拼装（`buildQueryUrl`）而不用 `setSearchParams`——
 * 后者会把整份 query 重新 `encodeURIComponent` 一遍，`/` 变成 `%2F`，链接白长一截。
 */

import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';

import {
  buildQueryUrl,
  decodeTrailKeys,
  encodeTrailKeys,
  readRawQueryParam,
} from '../../../../utils/route-query';

import {
  useCollectionTrail,
  type CollectionNode,
} from './useCollectionTrail';

export const useTrailWithUrl = <Entry>(
  root: CollectionNode<Entry>,
  param: string,
): ReturnType<typeof useCollectionTrail<Entry>> => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  const keys = useMemo(
    () => decodeTrailKeys(readRawQueryParam(search, param)),
    [search, param],
  );

  const onKeysChange = useCallback(
    (next: string[]) => {
      const href = buildQueryUrl(pathname, search, param, encodeTrailKeys(next));

      if (href !== `${pathname}${search}`) {
        navigate(href);
      }
    },
    [navigate, param, pathname, search],
  );

  return useCollectionTrail(root, keys, onKeysChange);
};
