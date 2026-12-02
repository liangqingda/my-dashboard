/**
 * 标题目录 sidebar 的收起状态：列宽固定（常规 184px、全屏 232px，由 CSS 定），
 * 点右边缘的按钮在展开 / 收起之间对切。
 *
 * 收起状态记在 localStorage 的偏好对象里（字段名见 `../constants` 的 `OUTLINE_COLLAPSED_FIELD`，
 * 命名空间由调用方给，主预览与两种子预览各一份），换篇 / 重开 / 刷新都保持。
 *
 * 窄屏（≤720px）目录是一条横带，收起按钮与收起偏好都不生效：按钮由 `OutlineNav` 的 `hidden` 隐藏，
 * 横带上即便存过收起态内容也照常显示（见 `index.scss` 的媒体查询）。
 */

import { useCallback } from 'react';

import { useStoredField } from '@/hooks/useStoredField';
import { FLAG_FIELD_CODEC } from '@/utils/local-storage';

import { OUTLINE_COLLAPSED_FIELD } from '../constants';

/**
 * 管理目录的收起状态。
 *
 * @param storageKey 这层预览的偏好命名空间（主预览与两种子预览各记各的收起态）
 * @returns 是否收起（只留右边缘那条窄轨）、开合动作
 */
export const useOutlineCollapse = (storageKey: string) => {
  const [collapsed, setCollapsed] = useStoredField<boolean>(
    storageKey,
    OUTLINE_COLLAPSED_FIELD,
    FLAG_FIELD_CODEC,
  );

  const toggle = useCallback(() => {
    setCollapsed(!collapsed);
  }, [collapsed, setCollapsed]);

  return { collapsed, toggle };
};
