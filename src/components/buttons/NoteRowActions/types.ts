/**
 * 笔记行尾操作组的 props。
 */

/** 笔记行尾操作组（程序坞 + 复制）的入参 */
export type NoteRowActionsProps = {
  /** 这一篇已经在程序坞里：程序坞那颗按钮换成「从程序坞移除」 */
  docked: boolean;
  /** 这一篇的相对路径：复制用 */
  relativePath: string;
  /** 加入 / 移出程序坞；`sourceEl` 是按钮本体，用作飞入动画的起点 */
  onToggleDock: (sourceEl: HTMLElement | null) => void;
  /** 图标像素尺寸：看板行 14、表格行 15，与各自行里的复制同一档 */
  iconSize?: number;
  /** 表格形态：去掉自身 flex 壳与组内间距，间距交给外层操作列组 */
  bare?: boolean;
  /** 追加 class，由行外壳补显隐 / 居中排布 */
  className?: string;
};
