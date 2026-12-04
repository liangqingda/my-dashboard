/**
 * 待拖拽区纵向要跟住的那一列（`#main-navigation`）：顶边（顶栏高度）与高度（视口减顶栏）。
 *
 * **宽度刻意不量**：面板有自己的一档宽度（与展开态侧栏同宽，写在样式表里），收起成
 * 48px 图标轨时也不能跟着压窄——那个宽度里名字与底部三颗按钮都放不下，量出来是个不能用的值。
 * 宽度不参与开合，侧栏收起 / 展开也就不会把面板挤变形，更不会出现「收起时开的面板、
 * 展开后还是图标轨那么窄」。
 *
 * 观察侧栏节点本身而不是只听 `window.resize`：顶边与高度都是 AppShell 用 CSS 变量与 `dvh`
 * 算出来的，根字号或视口一变就该跟，观察节点比只听窗口事件少漏一类变化。
 * 量到的两个数没变就不写回状态——侧栏宽度过渡期间回调每帧都会来，状态跟着抖会白渲染整条面板。
 */

import { useEffect, useState } from 'react';

type TrayFrame = {
  /** 顶栏下沿（面板的顶边） */
  top: number;
  /** 面板高度：视口减顶栏 */
  height: number;
};

/**
 * @param enabled 是否要量：全屏（就地占一列）时位置与高度由布局给，侧栏被页面盖住、量它没有意义
 */
const useTrayFrame = (enabled = true) => {
  const [frame, setFrame] = useState<TrayFrame | null>(null);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const nav = document.getElementById('main-navigation');

    if (nav === null) {
      return undefined;
    }

    const measure = () => {
      const box = nav.getBoundingClientRect();

      setFrame((current) =>
        current !== null && current.top === box.top && current.height === box.height
          ? current
          : { height: box.height, top: box.top },
      );
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(nav);

    return () => observer.disconnect();
  }, [enabled]);

  return frame;
};

export default useTrayFrame;
