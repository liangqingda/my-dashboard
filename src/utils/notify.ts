/**
 * 一次性提示的唯一入口：包住 Mantine 的 `notifications.show`，补一条全站统一的行为——
 * 会自动收起的提示，点整条就地关掉，不必等计时走完。
 *
 * 只在会自动收起的提示上加这一手：`autoClose: false` 的常驻提示通常在等一个还在进行的
 * 状态（启动中 / 处理中 / 失败待处理），点一下就没会让人以为那件事已经结束了。
 */

import type { MouseEvent } from 'react';
import { notifications } from '@mantine/notifications';
import type { NotificationData } from '@mantine/notifications';

/**
 * 弹一条提示，返回它的 id（要在之外按 id 关闭时用）。
 * `autoClose` 不是 `false` 时，点整条即关；调用方已有的 `onClick` 先跑，再关。
 */
export const notify = (data: NotificationData): string => {
  let shownId = '';

  const dismissOnClick = (event: MouseEvent<HTMLDivElement>): void => {
    data.onClick?.(event);

    if (shownId) {
      notifications.hide(shownId);
    }
  };

  shownId = notifications.show(
    data.autoClose === false
      ? data
      : { ...data, 'data-dismiss-on-click': true, onClick: dismissOnClick },
  );

  return shownId;
};
