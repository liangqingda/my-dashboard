/**
 * header 的自动隐藏：鼠标一停就收起，一动就浮出。
 *
 * 媒体预览（图片 / 视频）打开时就该先看见画面，所以**启用时先是收起态**，第一次动鼠标才浮出；
 * 上层浮层开着时由 `FreeModal` 传 `enabled: false` 进来，恒为可见。
 * 监听挂在 window 上而不是 header 自身——header 收起后指针不可能再停在它上面，
 * 挂在它自己身上就再也唤不出来。每次活动都重置计时器，按住不放的移动不会被当成「静止」。
 *
 * 三个选择器圈出三种特殊区域：
 * - `holdSelector`：指针停在上面就不收起（传 header 自身），停在那一块里多久都保持可见，
 *   指针移到别处才开始计时收起；
 * - `ignoreSelector`：指针在里面活动**不算唤出**（如播放器控制栏）。控制栏有自己的显隐节奏，
 *   在上面挪指针不该把 header 顶出来：一进去就当场收起，也不再排收起计时；
 * - `surfaceSelector`：只有落在框体（`.content`）里的指针活动才算数。弹窗外面那层遮罩
 *   不属于内容，在遮罩上晃鼠标不该把 header 唤出来——预览弹窗非全屏时四周都是遮罩，
 *   指针只是路过窗外，画面里的标题栏忽然浮出就很怪。
 *
 * 只认指针移动 / 滚轮：点击本身不算活动——点画面是切播放 / 收弹层，
 * 不该在按下那一刻顺手把 header 顶出来。
 *
 * 暂停（`enabled: false`）期间不排收起计时，所以**从暂停态回来时要补排一次**：
 * 列表弹层刚关、指针一动没动，不补就停在一直亮着，非得再晃一下鼠标才收。
 * 键盘唤出（快捷键开列表）没有指针活动可依，走 `reveal`：当场亮出，并从这一刻开始计时收起。
 */

import {
  useEffect,
  useRef,
  useState,
} from 'react';

import { HEADER_HIDE_DELAY } from '../constants';

type UseAutoHideHeaderOptions = {
  /** 是否启用自动隐藏（没有浮层 header 时传 `false`，恒为可见） */
  enabled: boolean;
  /** 静止多久收起（毫秒） */
  delay?: number;
  /** 指针停在命中的区域里就不收起（预览弹窗传 header 自身） */
  holdSelector?: string;
  /** 指针在命中的区域里活动不算唤出（如播放器控制栏） */
  ignoreSelector?: string;
  /** 指针必须落在命中的区域里才算活动（传弹窗内容框）：遮罩上不算 */
  surfaceSelector?: string;
};

/** header 显隐的当前状态与不靠指针的唤出 */
export type UseAutoHideHeaderResult = {
  /** header 当前是否该显示：未启用时恒为可见 */
  visible: boolean;
  /**
   * 不靠指针活动的唤出：键盘这类「指针没动但要它出来」的场景用。
   * 当场亮出，并从这一刻起按 `delay` 计时收起（指针正停在 header 上时不计时）。
   */
  reveal: () => void;
};

/**
 * 返回 header 当前是否应该显示：未启用时恒为可见；启用时按指针活动收放。
 */
export const useAutoHideHeader = ({
  delay = HEADER_HIDE_DELAY,
  enabled,
  holdSelector,
  ignoreSelector,
  surfaceSelector,
}: UseAutoHideHeaderOptions): UseAutoHideHeaderResult => {
  const [visible, setVisible] = useState(false);
  /** 显隐的即时副本：从暂停态回来时要判断「停之前是亮的还是收的」 */
  const visibleRef = useRef(false);
  /** `reveal` 由 effect 里那套计时器实现，换引用不影响调用方 */
  const revealRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useEffect(() => {
    if (!enabled) {
      // 暂停态 header 本来就恒为可见；这里只保证 `reveal` 不会指向上一轮那套已清掉的计时器
      revealRef.current = () => setVisible(true);

      return undefined;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    // 指针是否正停在「不收起」区域里；在里面时不排收起计时
    let holding = false;

    const clearTimer = () => {
      if (timer === undefined) {
        return;
      }

      clearTimeout(timer);
      timer = undefined;
    };

    const hide = () => setVisible(false);

    const restartTimer = () => {
      clearTimer();
      timer = setTimeout(hide, delay);
    };

    /** 命中的事件目标是否落在某个选择器圈出的区域里 */
    const hits = (target: Element | null, selector?: string) =>
      selector !== undefined && target !== null && target.closest(selector) !== null;

    /**
     * 指针此刻是否停在「不收起」区域：刚恢复启用时没有指针事件可依，只能按 DOM 的 `:hover` 问一次。
     * 收起态的 header 不吃指针事件，问不到 hover 也正好——那时它本来也不该按住显示。
     */
    const pointerHolding = () =>
      holdSelector !== undefined &&
      Array.from(document.querySelectorAll(holdSelector)).some((element) =>
        element.matches(':hover'),
      );

    /** 指针移动 / 滚轮：亮出 header，并按这次活动重新计时收起 */
    const handleActivity = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;

      // 遮罩这类框体外的区域：不算唤出，header 当场收起（指针只是路过窗外）
      if (surfaceSelector !== undefined && !hits(target, surfaceSelector)) {
        holding = false;
        clearTimer();
        hide();

        return;
      }

      // 控制栏这类自己管显隐的 chrome：header 当场收起，也不重新计时
      if (hits(target, ignoreSelector)) {
        holding = false;
        clearTimer();
        hide();

        return;
      }

      holding = hits(target, holdSelector);

      setVisible(true);

      if (holding) {
        clearTimer();

        return;
      }

      restartTimer();
    };

    /** 指针离开页面时（还停在 header 上就关掉窗口）：不再算「停在 header 上」，照常收起 */
    const handleLeaveWindow = () => {
      if (!holding) {
        return;
      }

      holding = false;
      restartTimer();
    };

    /** 键盘唤出：没有指针活动可依，亮出来后照常排收起计时 */
    revealRef.current = () => {
      setVisible(true);
      holding = pointerHolding();

      if (holding) {
        clearTimer();

        return;
      }

      restartTimer();
    };

    /*
     * 从「暂停唤出」（列表 / 设置弹层压着、裁剪中）回来：这一段里指针一动没动，
     * 既没排收起计时也没收到活动事件，不在这里补一次，header 就会一直亮着。
     */
    holding = pointerHolding();

    if (visibleRef.current && !holding) {
      restartTimer();
    }

    window.addEventListener('pointermove', handleActivity);
    window.addEventListener('wheel', handleActivity, { passive: true });
    document.addEventListener('pointerleave', handleLeaveWindow);

    return () => {
      clearTimer();

      window.removeEventListener('pointermove', handleActivity);
      window.removeEventListener('wheel', handleActivity);
      document.removeEventListener('pointerleave', handleLeaveWindow);
    };
  }, [delay, enabled, holdSelector, ignoreSelector, surfaceSelector]);

  return {
    reveal: () => revealRef.current(),
    /** 非启用态恒为可见：暂停时不必再走一遍自动隐藏 */
    visible: !enabled || visible,
  };
};
