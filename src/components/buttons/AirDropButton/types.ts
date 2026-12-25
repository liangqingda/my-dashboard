/**
 * 隔空投送按钮的入参。
 *
 * 一颗按钮负责「打开系统面板」这一个动作：投哪些文件由调用方给，
 * 能不能出这颗按钮（macOS + 本机接口）由按钮自己判——不支持的宿主上整颗不渲染。
 */

import type { AirdropTarget } from '@/contracts/files';
import type { FreeIconActionSize } from '@/components/buttons/FreeIconAction/types';

/** 隔空投送按钮的入参 */
export type AirDropButtonProps = {
  /** 要投送的文件：文件页给绝对路径，笔记页给仓库键 + 相对路径 */
  targets: readonly AirdropTarget[];
  /** tooltip 与 aria 文案，默认「隔空投送」；条目上带文件名时说清投的是哪一份 */
  label?: string;
  /** 图标像素尺寸，默认 16（瓦片操作条那一档） */
  iconSize?: number;
  /** 按钮尺寸档，默认 `sm` */
  size?: FreeIconActionSize;
  /** 压在媒体画面 / 深底片上：图标与提示取浅字档 */
  tipDark?: boolean;
  /** 追加 class，只补布局 */
  className?: string;
};
