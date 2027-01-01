/**
 * 置物架的全屏感知：弹窗上报的 CSS / 浏览器全屏，以及浏览器原生全屏事件。
 * 置物架条据此把已展开的条减淡；原生全屏时右下角控件整个让开，架条被快捷键 `J` 叫出来时同样减淡。
 */

import { useCallback, useEffect, useState } from 'react';

/** 全屏态与上报动作 */
export type UseShelfFullscreenResult = {
  /** 当前打开的全屏弹窗数量 */
  fullscreenCount: number;
  /** 浏览器是否处于原生全屏 */
  nativeFullscreen: boolean;
  /** 弹窗登记 / 注销自己的全屏态 */
  reportFullscreen: (id: string, active: boolean) => void;
};

export const useShelfFullscreen = (): UseShelfFullscreenResult => {
  const [ids, setIds] = useState<readonly string[]>([]);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setNativeFullscreen(document.fullscreenElement !== null);

    sync();
    document.addEventListener('fullscreenchange', sync);

    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const reportFullscreen = useCallback((id: string, active: boolean) => {
    setIds((current) => {
      const present = current.includes(id);

      if (active === present) {
        return current;
      }

      return active ? [...current, id] : current.filter((item) => item !== id);
    });
  }, []);

  return {
    fullscreenCount: ids.length,
    nativeFullscreen,
    reportFullscreen,
  };
};
