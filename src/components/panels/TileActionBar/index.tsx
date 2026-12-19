/**
 * 瓦片操作条：hover 才浮出的那组图标按钮压的底片，全站只有这一份配方。
 *
 * 文件页的文件夹 / 文件 / 应用瓦片与笔记网格的条目共用它；**贴哪一角归调用方**
 * （文件页右上、条目左上，见各自的 `index.scss`），底片本身不按页面另配。
 * 显隐由瓦片外壳 `GridTile` 的操作层管，这里不自己设 `opacity`，免得两层各管一半。
 *
 * 带 `data-tile-actions`：文件页的「点瓦片不打开」判定与飞入程序坞时裁掉操作条都认这个属性。
 */

import { cx } from '@/utils/cx';

import type { TileActionBarProps } from './types';

import styles from './index.scss';

const TileActionBar = ({ bare = false, children, className }: TileActionBarProps) => (
  <div
    className={cx(styles.bar, bare && styles.bare, className)}
    data-tile-actions="true"
  >
    {children}
  </div>
);

export default TileActionBar;
