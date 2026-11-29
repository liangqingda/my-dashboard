/**
 * 设为网站背景确认弹窗的入参：要铺哪一张、取消与确认。
 */

import type { SiteBackgroundRequest } from '../hooks/useSiteBackground';

/** 弹窗的入参 */
export type SiteBackgroundConfirmProps = {
  /** 等待确认的图片；null 表示弹窗关闭 */
  request: SiteBackgroundRequest | null;
  /** 取消 / 关闭弹窗 */
  onCancel: () => void;
  /** 确认设为网站背景 */
  onConfirm: () => void;
};
