/**
 * 笔记操作组的 props。
 */

import type { AirdropTarget } from '@/contracts/files';

/**
 * 笔记操作组（程序坞 + 复制 + 隔空投送）的入参：每颗各自按「给不给」出现——
 * 表格行 / 看板行两颗都给，笔记网格的条目按这一页的能力给。
 */
export type NoteRowActionsProps = {
  /**
   * 隔空投送这一篇：本地文件才传（文件绝对路径，或记录仓库 + 相对路径），不传就不画这一颗。
   * 记录集这类「不是一篇本地文件」的条目不给——没有可投的那一份
   */
  airdrop?: AirdropTarget;
  /** 这一篇已经在程序坞里：程序坞那颗按钮换成「从程序坞移除」；不传按未收录画 */
  docked?: boolean;
  /** 加入 / 移出程序坞；`sourceEl` 是按钮本体，用作飞入动画的起点。不传就不画这一颗 */
  onToggleDock?: (sourceEl: HTMLElement | null) => void;
  /**
   * 要复制的原文（笔记的相对路径 / 记录 ID 这类）；不传就不画复制那一颗。
   * 组件不知道这个值是什么，也不替调用方拼。
   */
  relativePath?: string;
  /** 复制那颗的含义与默认 tooltip，默认「复制相对路径」 */
  copyLabel?: string;
  /** 图标像素尺寸：看板行 14、表格行 15、瓦片操作条 16 */
  iconSize?: number;
  /** 压在瓦片操作条的深底片上：两颗按钮都取浅图标档（`tipDark`） */
  tipDark?: boolean;
  /** 表格形态：组内间距取 6px（贴 `FreeTable.ActionGroup` 的节奏） */
  bare?: boolean;
  /** 追加 class，由行外壳补显隐 / 居中排布 */
  className?: string;
};
