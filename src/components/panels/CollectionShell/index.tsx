/**
 * 集合浏览外壳：顶部路径条 + 下面这一块浏览区，网格与表格两档共用一份。
 *
 * 路径条固定在上、不随内容滚动；内容撑满剩余高度、滚动发生在各自内部（网格的凹槽、
 * 表格自己的滚动视口）。「根段配家图标」与文件页面包屑同一口径，别在页面里各拼一条。
 *
 * 没有段序（程序坞页）时整条路径不画，浏览区直接占满——留一条空路径只会白占 20px。
 */

import { IconHome } from '@tabler/icons-react';

import PathTrail from '@/components/panels/PathTrail';

import type { CollectionShellProps } from './types';

import styles from './index.scss';

const CollectionShell = ({ children, trail = [] }: CollectionShellProps) => (
  <div className={styles.area}>
    {trail.length === 0 ? null : (
      <PathTrail
        ariaLabel="当前分类路径"
        items={trail.map((item, index) => ({
          /* 根统一用「家」：与文件页面包屑的根同一颗，别处不再换「全部文件夹」这类图标 */
          icon: index === 0 ? <IconHome aria-hidden="true" size={14} /> : undefined,
          key: item.key,
          label: item.label,
          onClick: item.onClick,
        }))}
      />
    )}
    {children}
  </div>
);

export default CollectionShell;
