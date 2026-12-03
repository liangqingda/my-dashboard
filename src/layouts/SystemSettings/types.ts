/**
 * 顶栏系统设置入口的入参：按钮外观由顶栏决定。
 *
 * 顶栏那一组控件（刷新浏览器 / 系统设置 / 主题）比页面标题栏的图标按钮更大一号、墨色更深，
 * 页面里的设置、刷新按钮因此不会与它们混成同一个东西；不传就落回页面标题栏那一档。
 */

import type {
  FreeIconActionSize,
  FreeIconActionTone,
} from '@/components/buttons/FreeIconAction/types';

/** 系统设置入口的入参 */
export type SystemSettingsProps = {
  /** 触发按钮的尺寸档，默认 `sm`（页面标题栏与表格操作列那一档） */
  buttonSize?: FreeIconActionSize;
  /** 触发按钮的语气，默认 `normal`（常态弱色） */
  buttonTone?: FreeIconActionTone;
};
