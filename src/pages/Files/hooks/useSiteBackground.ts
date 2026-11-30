/**
 * 「设为网站背景」编排：列表瓦片与表格行的同一颗按钮共用这一套。
 *
 * 与桌面墙纸不同，这一步只改本站自己的设置（`app:settings.wallpaper`），不调中间件，
 * 所以确认后同步落盘、不需要请求态：确认层与成功提示收在这里，页面只接一个入口。
 */

import { useCallback, useState } from 'react';

import { useSettings } from '@/settings/hooks/useSettings';
import { notify } from '@/utils/notify';

/** 等待确认设为网站背景的一张图 */
export type SiteBackgroundRequest = {
  /** 文件名（不含路径）：确认弹窗与成功提示里说「哪一张」 */
  name: string;
  /** 图片绝对路径：直接写进设置，由布局层解析成图片地址 */
  path: string;
};

/** 设为网站背景编排的返回 */
export type UseSiteBackgroundResult = {
  /** 等待确认的图片；null 表示确认弹窗关闭 */
  request: SiteBackgroundRequest | null;
  /** 点按钮：记下目标，先弹二次确认 */
  requestSiteBackground: (request: SiteBackgroundRequest) => void;
  /** 取消：只关弹窗，不改设置 */
  cancel: () => void;
  /** 确认：把这张图写进网站背景 */
  confirm: () => void;
};

export const useSiteBackground = (): UseSiteBackgroundResult => {
  const { update } = useSettings();
  const [request, setRequest] = useState<SiteBackgroundRequest | null>(null);

  const requestSiteBackground = useCallback(
    (target: SiteBackgroundRequest) => {
      setRequest(target);
    },
    [],
  );

  const cancel = useCallback(() => setRequest(null), []);

  const confirm = () => {
    if (request === null) {
      return;
    }

    update({ wallpaper: request.path });
    notify({
      title: '已设为网站背景（仅适用于暗色主题）',
      message: `「${request.name}」已铺到整站背景`,
      color: 'teal',
      autoClose: 4000,
    });
    setRequest(null);
  };

  return { cancel, confirm, request, requestSiteBackground };
};
