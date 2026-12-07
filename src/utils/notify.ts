/**
 * 一次性提示的唯一入口：包住 Mantine 的 `notifications.show`，补一条全站统一的行为——
 * 会自动收起的提示，以及 error（red）终态错误，点整条就地关掉，不必等计时走完。
 *
 * 常驻提示分两种：等待某个进行中状态、或带动作按钮的提示（非 red）不挂点关，点一下
 * 就没会让人以为那件事已经结束；red 错误已经是终态，手动关闭不影响任何进行中流程，
 * 所以放开整条点关。
 */

import type { MouseEvent } from 'react';
import { notifications } from '@mantine/notifications';
import type { NotificationData } from '@mantine/notifications';

/**
 * 弹一条提示，返回它的 id（要在之外按 id 关闭时用）。
 * 可点关的提示点整条即关；调用方已有的 `onClick` 先跑，再关。
 */
export const notify = (data: NotificationData): string => {
  let shownId = '';

  const dismissOnClick = (event: MouseEvent<HTMLDivElement>): void => {
    data.onClick?.(event);

    if (shownId) {
      notifications.hide(shownId);
    }
  };

  /** 自动收起的提示与 red 终态错误整条可点关；其余常驻提示保持原样 */
  const dismissibleOnClick = data.autoClose !== false || data.color === 'red';

  shownId = notifications.show(
    dismissibleOnClick
      ? { ...data, 'data-dismiss-on-click': true, onClick: dismissOnClick }
      : data,
  );

  return shownId;
};
