/**
 * 弹层内容区容器：收口内容到弹层内壁的四周外边距。
 *
 * 只管「内容区到弹层边缘」这一档留白——上下左右 padding 档位在这里给，
 * 字段 / 分组块 / 条目各自的块内边距仍归它们自己的组件；内容之间的纵向间距由调用方的
 * `Stack` / `Group` 排，这里不另设 gap。
 *
 * 高度永远随内容、四向留白永远保留：它不参与外层的高度分配，也不替谁撑满、不让掉某一面，
 * 所以不用按场景传开关。要让内容在中间滚、收尾行沉底，由调用方把本组件放进自己的滚动区里
 * （滚动区当外层 flex 子项），而不是让本组件去承担收缩。
 */

import type { CSSProperties, ReactNode } from 'react';

import styles from './index.scss';

/** 弹层内容区容器的入参 */
export type FreePanelBodyProps = {
  /** 内容 */
  children: ReactNode;
  /** 四周外边距（px），默认 12；紧凑小面板传 8，自带行内留白的菜单不走这里 */
  padding?: number;
};

const DEFAULT_PADDING = 12;

const FreePanelBody = ({
  children,
  padding = DEFAULT_PADDING,
}: FreePanelBodyProps) => {
  const style: CSSProperties = { padding };

  return (
    <div className={styles.body} style={style}>
      {children}
    </div>
  );
};

export default FreePanelBody;
