/**
 * 整屏全屏：走浏览器 Fullscreen API，把整个页面铺到屏幕上（不是把某个框体放大到视口）。
 *
 * 视频预览与图片预览共用这一份：两者的差别只在「全屏里固定什么」，状态与失败处理相同。
 * 状态不存 localStorage：进入全屏需要用户手势，刷新后自动恢复全屏会被浏览器拒绝，
 * 记下来只会得到一个「明明记着却进不去」的偏好。退出（Esc / 再点一次）都由
 * `fullscreenchange` 同步，调用方不自己猜状态。
 *
 * 整屏是**页面级会话**，不属于某一扇弹窗：坞窗之间切换时，同一个会话要交给新窗。
 * 否则旧窗卸载的兜底退出、或恢复动作里的「先退出整屏」会把全屏一起退掉——切过去就掉全屏。
 * 会话归属见下面的 `fullscreenOwner`，切坞时由 `handOffBrowserFullscreen` 主动交接。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

/** 整屏全屏 hook 的返回 */
export type UseBrowserFullscreenResult = {
  /** 当前是否处于整屏全屏 */
  active: boolean;
  /** 直接进入全屏；`silent` 为真时失败不弹通知（默认全屏用，浏览器不给手势就静默放弃） */
  enter: (options?: { silent?: boolean }) => Promise<void>;
  /** 切换全屏；浏览器拒绝时给一条红色通知 */
  toggle: () => void;
  /** 主动退出全屏（关弹窗时用），已经不在全屏时直接返回 */
  exit: () => Promise<void>;
};

/** 调用方选项 */
export type UseBrowserFullscreenOptions = {
  /** 需要自动进全屏时为真；浏览器不给手势就静默放弃 */
  autoEnter?: boolean;
  /**
   * 是否认领现有的整屏会话，默认 `true`。
   * 收进程序坞、实例还留着但框体藏起来的窗（视频停泊）传 `false`：
   * 它不是当前看得见的那一扇，不能在换窗后把会话从新窗手里抢回来。
   */
  claim?: boolean;
};

/**
 * 同一时刻只允许一次 `requestFullscreen`：页面弹窗与程序坞窗口可能同时挂着，
 * 两个 hook 各收到一次 F 会把请求叠在一起，后一次直接报 `Permissions check failed`。
 */
let fullscreenRequestInFlight = false;

/**
 * 当前整屏会话的归属：`null` 表示没有归属（浏览器自己进的，或刚交给下一扇窗）。
 * 只有归属者关闭 / 卸载时才退出；别的窗只是同步显示成全屏，不替它退。
 */
let fullscreenOwner: object | null = null;

/**
 * 把整屏会话交给下一扇即将挂载的窗：清空归属，旧窗卸载不再退出；新窗挂载后认领。
 * 坞内换一条内容前调用（目标窗也用 Fullscreen API 时）。
 */
export const handOffBrowserFullscreen = (): void => {
  if (document.fullscreenElement !== null) {
    fullscreenOwner = null;
  }
};

/** 浏览器全屏状态同步 + 主动退出全屏；失败不抛给调用方，只提示一次 */
export const useBrowserFullscreen = (
  options: UseBrowserFullscreenOptions = {},
): UseBrowserFullscreenResult => {
  const [active, setActive] = useState(
    () => document.fullscreenElement !== null,
  );
  /** 这一次会话的认领凭证：卸载时只退出自己认领的那一次 */
  const ownerRef = useRef<object>({});
  /** 认不认领现有会话（停泊的坞窗不认） */
  const claim = options.claim !== false;

  useEffect(() => {
    const sync = () => {
      const inFullscreen = document.fullscreenElement !== null;

      if (!inFullscreen) {
        fullscreenOwner = null;
      }

      setActive(inFullscreen);
    };

    document.addEventListener('fullscreenchange', sync);
    // 挂载时可能已有别的弹窗占着整屏：先同步一次，别把自己当成「没全屏」
    sync();

    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  /*
   * 每轮提交后补认领：交接把归属清空后，谁当前看得见谁认领。
   * 不只在挂载时认：视频停泊实例换回「开着」不会重新挂载，也要能接回会话。
   * 停泊（框体藏着）的窗 `claim=false`，不抢。
   */
  useEffect(() => {
    if (!claim) {
      return;
    }

    if (document.fullscreenElement !== null && fullscreenOwner === null) {
      fullscreenOwner = ownerRef.current;
    }
  });

  /** 关窗 / 卸载时兜底退出：浏览器还在全屏就把它退掉，失败说明本来就不在全屏 */
  useEffect(
    () => () => {
      const owner = ownerRef.current;

      // 已经交接 / 别人接手：会话不归这一扇，不替它退
      if (fullscreenOwner !== owner) {
        return;
      }

      fullscreenOwner = null;

      /*
       * 同一趟提交里接手的新窗会先认领；等一个微任务再决定退不退，
       * 别把「刚切过去的那一扇」的全屏退掉（StrictMode 的二次挂载同理）。
       */
      queueMicrotask(() => {
        if (fullscreenOwner !== null || document.fullscreenElement === null) {
          return;
        }

        void document.exitFullscreen().catch(() => undefined);
      });
    },
    [],
  );

  const exit = useCallback(async (): Promise<void> => {
    if (document.fullscreenElement === null) {
      return;
    }

    try {
      await document.exitFullscreen();
      fullscreenOwner = null;
    } catch {
      // 退出失败说明浏览器已经不在全屏，没有需要补救的状态
    }
  }, []);

  const enter = useCallback(
    async (options: { silent?: boolean } = {}): Promise<void> => {
      if (
        fullscreenRequestInFlight ||
        document.fullscreenElement !== null
      ) {
        return;
      }

      fullscreenRequestInFlight = true;

      try {
        await document.documentElement.requestFullscreen();
        fullscreenOwner = ownerRef.current;
      } catch (error) {
        if (options.silent) {
          return;
        }

        notify({
          autoClose: false,
          color: 'red',
          message: getErrorMessage(error, '浏览器拒绝了这次全屏请求'),
          title: '全屏失败',
        });
      } finally {
        fullscreenRequestInFlight = false;
      }
    },
    [],
  );

  const toggle = useCallback(() => {
    if (document.fullscreenElement !== null) {
      void exit();

      return;
    }

    void enter();
  }, [enter, exit]);

  /** 自动进全屏：只在 `autoEnter` 变真时尝试一次，用户的点击激活窗口时才可能成功 */
  useEffect(() => {
    if (options.autoEnter === true) {
      void enter({ silent: true });
    }
  }, [enter, options.autoEnter]);

  return { active, enter, exit, toggle };
};
