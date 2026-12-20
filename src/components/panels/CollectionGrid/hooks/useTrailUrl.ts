/**
 * 集合网格下钻层级与地址栏 query 的双向同步。
 *
 * 层级键链以 URL 为唯一持有处：初始挂载从 query 读层级，点开 / 回上一层 /
 * 点路径跳层都回写 query（push 历史栈，浏览器后退可逐层回退），浏览器前进
 * 后退时 query 变化又直接驱动层级重算。筛选、关键词、视图形态等展示偏好仍
 * 留 localStorage，不进 URL。
 *
 * 编码口径见 `utils/route-query`：键链用逗号分隔，整段编码；空段用 `-` 占位。
 */

import { useCallback, useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router';

import {
  buildQueryUrl,
  decodeTrailKeys,
  encodeTrailKeys,
} from '../../../../utils/route-query';

import {
  useCollectionTrail,
  type CollectionNode,
} from './useCollectionTrail';

export const useTrailWithUrl = <Entry>(
  root: CollectionNode<Entry>,
  param: string,
): ReturnType<typeof useCollectionTrail<Entry>> => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const keys = useMemo(
    () => decodeTrailKeys(searchParams.get(param)),
    [searchParams, param],
  );

  const onKeysChange = useCallback(
    (next: string[]) => {
      setSearchParams(
        buildQueryUrl(
          location.pathname,
          searchParams.toString(),
          param,
          encodeTrailKeys(next),
        ),
      );
    },
    [location.pathname, param, searchParams, setSearchParams],
  );

  return useCollectionTrail(root, keys, onKeysChange);
};
