import { useContext } from 'react';

import { ShelfContext } from '../context';
import type { ShelfContextValue } from '../types';

/** 需要置物架能力的地方（弹窗、顶栏、布局）用它；没有 Provider 时直接报错，别默默吞掉 */
export const useShelf = (): ShelfContextValue => {
  const value = useContext(ShelfContext);

  if (value === null) {
    throw new Error('置物架未初始化：请把 ShelfProvider 挂到 App 层');
  }

  return value;
};

/** 弹窗里用：没有 Provider 时返回 null，弹窗按普通弹窗渲染（如单测里） */
export const useShelfOptional = (): ShelfContextValue | null =>
  useContext(ShelfContext);
