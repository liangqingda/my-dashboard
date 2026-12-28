/**
 * 「Markdown 文件列表」弹层的契约：按钮在 header 里，弹层开在按钮下方，
 * 列打开这篇的那个页面本来有的那几篇。
 */

import type { MarkdownPreviewDocumentItem } from '../types';

/** 列表弹层的入参：条目与点选动作都来自调用方 */
export type DocumentListMenuProps = {
  /** 页面里的这几篇（顺序即弹层顺序，通常就是翻篇顺序） */
  items: readonly MarkdownPreviewDocumentItem[];
  /** 正在预览的这一篇 id */
  activeId: string;
  /** 弹层是否打开（开合归弹窗：与筛选 / 字号 / 文档内交互同一份 `panel` 状态） */
  opened: boolean;
  /** 开合变化（点按钮、点弹层外面、按 Esc 都会走到这里） */
  onChangeOpened: (opened: boolean) => void;
  /** 点选另一篇（只回传 id） */
  onSelect: (id: string) => void;
  /** 弹层层级：这排按钮都在预览弹窗里，恢复出来的程序坞窗层次更高，弹层要显式抬上去 */
  zIndex?: number;
  /** 按钮名与计数单位：缺省是「Markdown 文件列表 / 篇」，区块预览传「区块列表 / 块」 */
  label?: string;
  unit?: string;
};
