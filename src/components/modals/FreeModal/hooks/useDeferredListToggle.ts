/**
 * 列表快捷键的时序：chrome（浮层 header / 播放器控制栏）藏着时，先把它亮出来，
 * 等它落位再把列表弹层开出来。
 *
 * 列表是锚在 chrome 里那颗按钮上的：浮层 header 收起时整条上移，按那个位置算出来的弹层
 * 会浮高一整条；控制栏藏着时按钮只是透明度为 0，位置没动，但同一帧硬开也像凭空冒出一层。
 * 所以顺序固定为「先亮 chrome，落位后再开列表」；chrome 本来就亮着就直接开，不白等一个过渡。
 * 等落位的这段里再按一下，当作取消（两次开合不在半路撞在一起）。
 *
 * 两个回调按 ref 收着：调用方常写成行内箭头，按 deps 收会把待发的计时随每次渲染清掉。
 * 窗关掉时待发的计时一起清掉，不在半路把列表开出来。
 */

import {
  useCallback,
  useEffect,
  useRef,
} from 'react';

type UseDeferredListToggleOptions = {
  /** chrome 此刻是不是藏着：藏着就先亮出来再开列表 */
  chromeHidden: boolean;
  /** 亮 chrome 到落位的时长（毫秒）：与那层 chrome 自己的过渡同一档 */
  delay: number;
  /** 这扇窗开着才让这套时序跑（关窗时清掉待发的计时） */
  enabled: boolean;
  /** 列表弹层真正的开合（什么时候调用由本 hook 决定） */
  onToggle?: () => void;
  /** 把 chrome 亮出来（外壳的 header 用 hook 的 `reveal`，播放器用自己那份「先亮控制栏」的状态） */
  revealChrome: () => void;
  /** 亮 chrome 的收尾：用状态顶 chrome 的窗（视频控制栏）在这时把那个状态收回 */
  endReveal?: () => void;
};

/** 列表快捷键要用的两件事：开合，与「先别开了」 */
export type UseDeferredListToggleResult = {
  /** 开合列表：chrome 藏着时先亮 chrome，落位后再开 */
  toggle: () => void;
  /** 取消待发的开启（点画面收弹层这类不由快捷键发起的中断） */
  cancel: () => void;
};

export const useDeferredListToggle = ({
  chromeHidden,
  delay,
  enabled,
  endReveal,
  onToggle,
  revealChrome,
}: UseDeferredListToggleOptions): UseDeferredListToggleResult => {
  const timerRef = useRef<number | null>(null);
  /** 三个回调都写成 ref：调用方常传行内箭头，换成 deps 会让待发的计时在每次渲染时被清掉 */
  const revealRef = useRef(revealChrome);
  const endRevealRef = useRef(endReveal);
  const onToggleRef = useRef(onToggle);

  useEffect(() => {
    revealRef.current = revealChrome;
    endRevealRef.current = endReveal;
    onToggleRef.current = onToggle;
  }, [endReveal, onToggle, revealChrome]);

  const cancel = useCallback(() => {
    if (timerRef.current === null) {
      return;
    }

    window.clearTimeout(timerRef.current);
    timerRef.current = null;
    endRevealRef.current?.();
  }, []);

  const toggle = useCallback(() => {
    const open = onToggleRef.current;

    if (open === undefined) {
      return;
    }

    // 还在等 chrome 落位的第二下：当作取消
    if (timerRef.current !== null) {
      cancel();

      return;
    }

    if (!chromeHidden) {
      open();

      return;
    }

    revealRef.current();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      endRevealRef.current?.();
      open();
    }, delay);
  }, [cancel, chromeHidden, delay]);

  /** 关窗：不要在半路把列表开出来 */
  useEffect(() => {
    if (!enabled) {
      cancel();
    }
  }, [cancel, enabled]);

  /** 卸载：清掉挂着的计时 */
  useEffect(() => cancel, [cancel]);

  return { cancel, toggle };
};
