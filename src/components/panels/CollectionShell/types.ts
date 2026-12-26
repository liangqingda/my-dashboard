/** 集合浏览外壳的入参 */

import type { ReactNode } from 'react';

import type { CollectionTrailItem } from '@/components/panels/CollectionGrid/types';

/** 路径条 + 浏览区的外壳 */
export type CollectionShellProps = {
  /**
   * 从根到当前的段序：根统一配「家」图标，末段不传点击。
   * 不传（或给空数组）就整条不画——程序坞页没有层级可退，只有一列条目瓦片。
   */
  trail?: CollectionTrailItem[];
  /** 下面这块浏览区：网格凹槽或表格，撑满剩余高度、自己滚 */
  children: ReactNode;
};
