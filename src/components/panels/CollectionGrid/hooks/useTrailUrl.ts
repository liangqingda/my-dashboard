/**
 * 集合网格下钻层级与 URL query 的双向同步，配合 `useCollectionTrail` 使用。
 *
 * 分成两步，避免下钻状态在两处各持一份：
 * - `useTrailUrlInitial`：挂载时从地址栏解析初始层级，缺参数时从根开始；
 * - `useTrailUrlSync`：层级落定后回写地址栏，树解析时中间层缺失会停在上一层，
 *   以实际走到的路径为准；回写只 replace，不压历史栈。
 *
 * 只认中性的键链，不读业务页面的分类 / 组名词。
 */

import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import {
  buildQueryUrl,
  decodeTrailKeys,
  encodeTrailKeys,
} from '@/utils/route-query';

import { useCollectionTrail } from './useCollectionTrail';
import type { CollectionNode } from './useCollectionTrail';

/** 挂载时从地址栏读初始层级键链 */
export const useTrailUrlInitial = (param: string): string[] => {
  const [searchParams] = useSearchParams();

  return useState<string[]>(() =>
    decodeTrailKeys(searchParams.get(param)),
  )[0];
};

/**
 * 下钻状态 + URL 同步一体：等价于 `useCollectionTrail(root, useTrailUrlInitial(param))`，
 * 并把实际层级回写地址栏。页面只调这一个钩子即可。
 */
export const useTrailWithUrl = <Entry>(
  root: CollectionNode<Entry>,
  param: string,
) => {
  const initialKeys = useTrailUrlInitial(param);
  const trail = useCollectionTrail(root, initialKeys);

  useTrailUrlSync(trail.actualKeys, param);

  return trail;
};

/** 把实际走到的层级键链回写地址栏；空链时摘掉该参数 */
export const useTrailUrlSync = (
  actualKeys: readonly string[],
  param: string,
): void => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const encoded = encodeTrailKeys(actualKeys);
    const next = buildQueryUrl(
      location.pathname,
      location.search,
      param,
      encoded,
    );

    if (next !== `${location.pathname}${location.search}`) {
      navigate(next, { replace: true });
    }
  }, [location.pathname, location.search, navigate, actualKeys, param]);
};
