import { useCallback, useState } from 'react';

/**
 * 分组折叠状态：只留在会话内，不持久化；同一页面的多种视图（网格 / 表格 / 列表段）
 * 共用同一份收起集合。收起哪几段由调用方渲染时读取，切换只改集合本身。
 *
 * 键类型由调用方给定（各页的分组键不同），本层只做集合增删。
 */
export const useGroupCollapse = <K extends string>() => {
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<K>>(
    new Set(),
  );

  const toggleGroup = useCallback((key: K) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }, []);

  return { collapsedGroups, toggleGroup };
};
