/**
 * 集合网格下钻层级与地址栏 query 的双向同步。
 *
 * 层级键链以 URL 为唯一持有处：初始挂载从 query 读层级，点开 / 回上一层 /
 * 点路径跳层都回写 query（push 历史栈，浏览器后退可逐层回退），浏览器前进
 * 后退时 query 变化又直接驱动层级重算。
 *
 * 传入 `storageKey` 时再叠加一层本地兜底：地址栏没带该参数（从菜单重新进入、
 * query 被清空）时，挂载读一次 localStorage 里上次停留的层级，回来还停在原目录；
 * 层级变更同时写回本地。与文件页「地址栏缺 dir → 本地记住的目录」同一条口径。
 * 地址栏一旦带了参数，一律以地址栏为准，本地值只在挂载时兜底一次。
 *
 * 编码口径见 `utils/route-query`：键链用逗号分隔、只转义危险字符，`/` 与中文原样保留；
 * 空段用 `-` 占位。写地址栏走手工拼装（`buildQueryUrl`）而不用 `setSearchParams`——
 * 后者会把整份 query 重新 `encodeURIComponent` 一遍，`/` 变成 `%2F`，链接白长一截。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import {
  readStoredString,
  writeStoredString,
} from '../../../../utils/local-storage';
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
  storageKey?: string,
): ReturnType<typeof useCollectionTrail<Entry>> => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  const raw = readRawQueryParam(search, param);
  const urlKeys = useMemo(() => decodeTrailKeys(raw), [raw]);

  /** 挂载时读一次上次停留的层级：只作地址栏缺参时的兜底，之后以 URL 为准 */
  const [storedKeys] = useState<string[]>(() =>
    storageKey === undefined
      ? []
      : decodeTrailKeys(readStoredString(storageKey)),
  );

  /** 地址栏为准；没带参数才回落本地记住的层级 */
  const keys = raw === null ? storedKeys : urlKeys;

  const onKeysChange = useCallback(
    (next: string[]) => {
      const href = buildQueryUrl(pathname, search, param, encodeTrailKeys(next));

      if (href !== `${pathname}${search}`) {
        navigate(href);
      }

      if (storageKey !== undefined) {
        writeStoredString(storageKey, encodeTrailKeys(next));
      }
    },
    [navigate, param, pathname, search, storageKey],
  );

  /** 兜底恢复的层级补写进地址栏（replace，不多攒历史）：刷新 / 分享链接仍回到这一层 */
  const restored = raw === null && storedKeys.length > 0;
  const restoreRef = useRef(false);

  useEffect(() => {
    if (!restored || restoreRef.current) {
      return;
    }

    restoreRef.current = true;
    navigate(
      buildQueryUrl(pathname, search, param, encodeTrailKeys(storedKeys)),
      { replace: true },
    );
  }, [navigate, param, pathname, restored, search, storedKeys]);

  return useCollectionTrail(root, keys, onKeysChange);
};
