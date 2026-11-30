/**
 * 相册分组段的折叠状态：按分组键记住哪几段被收起。
 *
 * 切换分组方式后旧键自然失效（新段没有对应记录），不需要额外重置。
 */

import { useCallback, useState } from 'react';

/** 折叠状态的读写 */
export type UseAlbumCollapseResult = {
  /** 已收起的分组键 */
  collapsed: ReadonlySet<string>;
  /** 切某一段的展开 / 收起 */
  toggle: (key: string) => void;
};

/** 相册分组段的折叠状态 */
export const useAlbumCollapse = (): UseAlbumCollapseResult => {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  const toggle = useCallback((key: string) => {
    setCollapsed((current) => {
      const next = new Set(current);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }, []);

  return { collapsed, toggle };
};
