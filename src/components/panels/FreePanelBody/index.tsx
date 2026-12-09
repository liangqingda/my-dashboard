/**
 * 弹层内容区容器：收口内容到弹层内壁的四周外边距。
 *
 * 只管「内容区到弹层边缘」这一档留白——上下左右 padding 档位在这里给，
 * 字段 / 分组块 / 条目各自的块内边距仍归它们自己的组件；内容之间的纵向间距由调用方的
 * `Stack` / `Group` 排，这里不另设 gap。
 */

import type { CSSProperties, ReactNode } from 'react';

import { cx } from '@/utils/cx';

import styles from './index.scss';

/** 弹层内容区容器的入参 */
export type FreePanelBodyProps = {
  /** 内容 */
  children: ReactNode;
  /** 四周外边距（px），默认 12；紧凑小面板传 8，自带行内留白的菜单不走这里 */
  padding?: number;
  /**
   * 是否保留底部留白，默认 `true`。
   * 上接 `FreePanelFooter` 时传 `false`：底部间距让给 footer 的顶部 padding，
   * 避免内容壳底边距与 footer 顶边距叠成一圈空留白。
   */
  padBottom?: boolean;
  /**
   * 是否占满父级剩余高度，默认 `false`（高度随内容）。
   * 仅当壳内还有自己的滚动区（面板自滚、footer 固定）时传 `true`，
   * 让内部滚动子项拿到可收缩的剩余高度；整体在弹层框体内滚动的面板不要传。
   */
  fill?: boolean;
};

const DEFAULT_PADDING = 12;

const FreePanelBody = ({
  children,
  fill = false,
  padBottom = true,
  padding = DEFAULT_PADDING,
}: FreePanelBodyProps) => {
  const style: CSSProperties = {
    padding,
    paddingBottom: padBottom ? padding : 0,
  };

  return (
    <div className={cx(styles.body, fill && styles.fill)} style={style}>
      {children}
    </div>
  );
};

export default FreePanelBody;
