/**
 * 集合网格下钻层级与地址栏 query 的双向同步。
 *
 * 层级键链以 URL 为唯一持有处：初始挂载从 query 读层级，点开 / 回上一层 /
 * 点路径跳层都回写 query（push 历史栈，浏览器后退可逐层回退），浏览器前进
 * 后退时 query 变化又直接驱动层级重算。
 *
 * 传入 `storageKey` 时再叠加一层本地兜底：地址栏没带该参数（从菜单重新进入、
 * query 被清空）时，挂载读一次 localStorage 里上次停留的层级，回来还停在原目录；
 * 层级变更同时写回本地，**地址栏带进来的层级也算**（直达链接不能只在这一次生效）。
 * 与文件页「地址栏缺 dir → 本地记住的目录」同一条口径。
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

  /**
   * 本地兜底是否仍有效：只在本次挂载、地址栏还缺该参数时成立；用户主动改一次层
   * （含点「全部」回根、把参数摘掉）后即失效——否则摘参回到根会被又一次误判成
   * 「缺参兜底」，用本地记住的层级把页面钻回去，点根像没反应。
   */
  const [fallbackArmed, setFallbackArmed] = useState(
    raw === null && storedKeys.length > 0,
  );

  /** 地址栏为准；仅兜底仍有效且地址栏缺参时，才回落本地记住的层级 */
  const keys = raw !== null || !fallbackArmed ? urlKeys : storedKeys;

  const onKeysChange = useCallback(
    (next: string[]) => {
      /* 用户主动改层：本地兜底关闭，后续地址栏缺参一律按 URL 空链处理 */
      setFallbackArmed(false);

      const href = buildQueryUrl(pathname, search, param, encodeTrailKeys(next));

      if (href !== `${pathname}${search}`) {
        navigate(href);
      }
    },
    [navigate, param, pathname, search],
  );

  /**
   * 层级变更同时写回本地（`storageKey` 那一层兜底）——用户点开的层与地址栏带进来的层都算：
   * 点别处给的链接直达某一层（程序坞页段头、分享出去的链接）走的不是 `onKeysChange`，
   * 只同步在那一处的话，本地兜底还停在上次钻得更深的一层，离开再从菜单进这一页就退回旧位置，
   * 与刚才看到的层对不上。写请求的键链而不是解析后的实际层级——数据没加载完时不会把本地值清成空。
   */
  useEffect(() => {
    if (storageKey !== undefined) {
      writeStoredString(storageKey, encodeTrailKeys(keys));
    }
  }, [keys, storageKey]);

  /**
   * 兜底恢复的层级：挂载那一帧地址栏缺参且本地有值时，补写进地址栏（replace，不多攒历史）。
   * 只在挂载帧判断一次——之后用户主动回根 / 摘参，地址栏再缺参也不能把本地层级弹回去。
   */
  const [restoreOnMount] = useState(
    () => raw === null && storedKeys.length > 0,
  );
  const restoreRef = useRef(false);

  useEffect(() => {
    if (restoreRef.current) {
      return;
    }

    restoreRef.current = true;

    if (!restoreOnMount) {
      return;
    }

    navigate(
      buildQueryUrl(pathname, search, param, encodeTrailKeys(storedKeys)),
      { replace: true },
    );
  }, [navigate, param, pathname, restoreOnMount, search, storedKeys]);

  return useCollectionTrail(root, keys, onKeysChange);
};
