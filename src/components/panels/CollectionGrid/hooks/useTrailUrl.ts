/**
 * 集合网格下钻层级与地址栏 query 的双向同步。
 *
 * 层级键链以 URL 为唯一持有处：初始挂载从 query 读层级，点开 / 回上一层 /
 * 点路径跳层都回写 query（push 历史栈，浏览器后退可逐层回退），浏览器前进
 * 后退时 query 变化又直接驱动层级重算。筛选、关键词、视图形态等展示偏好仍
 * 留 localStorage，不进 URL。
 *
 * 编码口径见 `utils/route-query`：键链用逗号分隔，整段编码；空段用 `-` 占位。
 * 注意：`setSearchParams` 只接收 query 初始化值（对象 / URLSearchParams /
 * 查询串），不能把带 pathname 的整段 href 传进去，否则前导路径会被当成裸参数键编码进去。
 */

import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import {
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
  const [searchParams, setSearchParams] = useSearchParams();

  const keys = useMemo(
    () => decodeTrailKeys(searchParams.get(param)),
    [searchParams, param],
  );

  const onKeysChange = useCallback(
    (next: string[]) => {
      setSearchParams((prev) => {
        const params = new URLSearchParams(prev);
        const encoded = encodeTrailKeys(next);

        if (encoded === '') {
          params.delete(param);
        } else {
          params.set(param, encoded);
        }

        return params;
      });
    },
    [param, setSearchParams],
  );

  return useCollectionTrail(root, keys, onKeysChange);
};
