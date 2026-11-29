/**
 * 程序坞窗口的宿主：挂载业务窗口渲染器，并驱动收起 / 换窗的动画。
 *
 * 开窗（第一次从图标出来）不归这里：和页面里打开的弹窗一样由 `FreeModal` 从点击的那颗
 * 图标长出来（同一套 `useModalMotion`），宿主只负责坞内换窗的整屏滑动与收起回图标。
 * 取数慢的窗也因此在同一趟动画里骨架换正文，不会「先露一屏终态、再重播一遍」。
 *
 * 同一扇窗在同一个宿主里经历 `opening` 与 `closing`：收起时先改阶段、复用组件实例，
 * 动画结束才卸载。X / Esc 与空格一样收坞，只有「移除」走 `dismiss` 淡出。
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ComponentType } from 'react';

import { DOCK_DISMISS_DURATION, DOCK_SHRINK_DURATION } from '../constants';
import {
  dismissWindow,
  findDockRoot,
  findDockSurface,
  shrinkWindowToDock,
  slideOffset,
  slideWindowIn,
  waitForFrames,
} from '../utils/dock-motion';
import type { DockSlideDirection } from '../utils/dock-motion';
import { fadeDockOverlay, findDockOverlay } from '../utils/dock-overlay';
import type { DockEntry, DockWindowProps } from '../types';

import { DockWindowMotionContext } from './motion-context';

/** 已加载好的窗口渲染器 + 它的编排状态 */
export type DockWindowSlot = {
  Component: ComponentType<DockWindowProps>;
  /** 窗自身的身份：打开 / 换窗时定下，翻篇后不变（React key、根节点 id、开合动画都按它） */
  entry: DockEntry;
  /** 当前显示内容对应的条目：翻篇后更新，收起时缩回它的图标 */
  contentEntry: DockEntry;
  /** 移除时要从程序坞删掉的条目 id（关闭窗口顺手删当前这条） */
  removeId?: string;
  /** 第一次打开从图标中心长大（`genie`），换窗整屏滑动（`slide`），原地换内容不跑动画（`none`） */
  animate: 'genie' | 'slide' | 'none';
  /** 换窗方向：`next` 旧窗向左、新窗从右进，`prev` 反过来 */
  direction?: DockSlideDirection;
  /** 当前阶段；`closing` 时动画结束才卸载 */
  phase: 'opening' | 'closing';
  /** 重装次数：点回自己那颗图标时 +1，让窗口体按条目快照重新挂一次（窗本身不动） */
  revision?: number;
  /** 收起结束后是否把条目从程序坞删掉（关闭为 true，最小化为 false） */
  removeOnExit: boolean;
  /** 退出方式：缩回图标，或按弹窗默认淡出 */
  exit?: 'minimize' | 'dismiss';
};

type DockWindowHostProps = {
  /** 收起动画结束 */
  onExited: () => void;
  /** 用户关闭当前窗口：由 Provider 决定「先淡出再删条目」 */
  onRequestClose: () => void;
  /** 要渲染的那扇窗 */
  slot: DockWindowSlot;
};

const DockWindowHost = ({ onExited, onRequestClose, slot }: DockWindowHostProps) => {
  const {
    Component,
    animate,
    contentEntry,
    direction = 'next',
    entry,
    exit = 'minimize',
    phase,
    revision = 0,
  } = slot;
  const onExitedRef = useRef(onExited);

  useEffect(() => {
    onExitedRef.current = onExited;
  }, [onExited]);

  useLayoutEffect(() => {
    // 从图标长大（genie）交给 `FreeModal` 自己播：这里不动框体、也不等正文
    if (phase === 'opening' && animate === 'genie') {
      return undefined;
    }

    const controller = new AbortController();
    const isCancelled = () => controller.signal.aborted;
    const entryId = entry.id;

    /*
     * 换窗滑动：新框体先摆到屏外、遮罩直接到位，动画起来之前不露出终态。
     * 框体由弹窗组件渲染，可能晚一两帧才挂，所以找到之后要再补一次。
     */
    const captureSlideFrame = () => {
      const content = findDockSurface(entryId);

      if (content !== null) {
        content.style.transformOrigin = 'center';
        content.style.transform = `translate3d(${slideOffset(content, direction)}px, 0, 0)`;
      }

      const overlay = findDockOverlay(findDockRoot(entryId));

      if (overlay !== null) {
        overlay.style.opacity = '1';
      }
    };

    if (phase === 'opening') {
      captureSlideFrame();
    }

    const run = async () => {
      // 窗已经开着、只是把内容换回它自己那条：不动几何，直接结束
      if (phase === 'opening' && animate === 'none') {
        return;
      }

      const content = await waitForFrames(() => findDockSurface(entryId));

      if (content === null) {
        if (phase === 'closing') {
          onExitedRef.current();
        }

        return;
      }

      if (isCancelled()) {
        return;
      }

      const root = findDockRoot(entryId);

      if (phase === 'opening') {
        captureSlideFrame();
        await slideWindowIn(content, direction);

        return;
      }

      // 上一条动画可能还在跑：取消，别让两条动画抢同一个 transform
      content.getAnimations().forEach((animation) => animation.cancel());
      content.style.pointerEvents = 'none';

      if (exit === 'dismiss') {
        fadeDockOverlay(root, 'out', DOCK_DISMISS_DURATION);
        await dismissWindow(content);
      } else {
        fadeDockOverlay(root, 'out', DOCK_SHRINK_DURATION);
        await shrinkWindowToDock(content, contentEntry.id);
      }

      if (!isCancelled()) {
        onExitedRef.current();
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [animate, contentEntry.id, direction, entry.id, exit, phase, revision]);

  // `revision` 变一次就重挂一次窗口体：点回自己那颗图标时把内容装回条目快照
  return (
    <DockWindowMotionContext.Provider value={animate === 'genie' ? 'self' : 'host'}>
      <Component
        entry={entry}
        key={`${entry.id}#${revision}`}
        onRequestClose={onRequestClose}
      />
    </DockWindowMotionContext.Provider>
  );
};

export default DockWindowHost;
