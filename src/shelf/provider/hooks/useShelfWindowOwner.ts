/**
 * 这扇架窗挂在哪颗图标上：开窗时是打开它的那一条，之后一直不变。
 *
 * 窗里翻到置物架里另一条内容不改挂——改挂会让那颗图标的点击被认成「同一扇窗装回内容」
 * （`restoreShelfWindow` 的 `ownerId === id` 分支），于是两条条目共用一个窗实例：
 * 谁也没被停泊，来回点就各自重新挂 `<video>`、重新读一遍。图标激活与 hover 提示看
 * 窗上报的当前内容（`windowEntryId`），不看这里；收录动作、X 删哪条仍按它。
 */

import { useCallback, useRef, useState } from 'react';

export const useShelfWindowOwner = () => {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const ownerRef = useRef<string | null>(ownerId);

  const writeOwner = useCallback((id: string | null) => {
    ownerRef.current = id;
    setOwnerId(id);
  }, []);

  return { ownerId, ownerRef, writeOwner };
};
