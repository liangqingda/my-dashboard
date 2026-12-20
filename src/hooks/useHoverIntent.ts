/**
 * 悬停 / 聚焦意图：鼠标停住或键盘聚焦到目标元素上时为 true，移开或失焦回 false。
 *
 * 用来把「只在被指到时才有意义」的重东西推迟到那一刻再创建：Tooltip 这类组件每次挂载
 * 都要建一套浮动定位实例，页面上几百个条目各自常驻一个，静止状态下的成本全白付；
 * 量宽这种强制布局读同理，几百条各量一次就是把一次布局拆成几百次重排。
 *
 * 返回的 handlers 要铺在**真正被指的那个元素**上。`onEnter` 在进入的同一事件里同步跑一次，
 * 供调用方现场量宽 / 取当前值，省掉「先进来、下一帧才拿到结果」的闪烁。
 *
 * 浮层要能被指针移进去（长内容 tip 要在里面滚动）时传 `closeDelay`，并把第三个返回值
 * `layerHandlers` 铺在浮层内容上：目标与浮层之间隔着一道空隙，离开目标就立刻收起的话，
 * 指针还在跨空隙的路上浮层已经消失，永远指不到里面。这层宽限只推迟「收起」，
 * 不传时仍是立刻收起（`FreeIconAction` 这类短提示不需要交互）。
 *
 * 不用 `@mantine/hooks` 的 `useHover`：它给的是 `ref` + `hovered` 状态，状态变化要等下一轮渲染
 * 才可见；这里要的是 handlers 直接铺在已有节点上（`FreeTruncatedText`、`CopyIconButton` 不换自己的
 * 节点），且 `onEnter` 在进入的同一事件里同步执行，语义与它不重合，见 `docs/dependencies.md`。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 指针从目标跨到浮层的宽限：tip 与触发节点之间隔着 offset 与箭头那一段（十几像素），
 * 宽限太短会在指针走到之前收起，太长则移开后浮层赖着不走。
 */
export const HOVER_LAYER_GRACE_MS = 220;

/** 铺在被指元素上的四个事件处理器 */
type HoverIntentHandlers = {
  /** 鼠标移入：算「指到了」 */
  onMouseEnter: () => void;
  /** 鼠标移出：立刻取消（传了 `closeDelay` 时按宽限推迟） */
  onMouseLeave: () => void;
  /** 键盘聚焦：和悬停同等对待，键盘用户也拿得到提示 */
  onFocus: () => void;
  /** 失焦：立刻取消 */
  onBlur: () => void;
};

/** 铺在浮层内容上的两个处理器：移进浮层撤销收起、移出浮层按同一段宽限收起 */
type HoverIntentLayerHandlers = {
  /** 指针进入浮层：撤销挂着的那次收起 */
  onMouseEnter: () => void;
  /** 指针离开浮层：重新按宽限排一次收起 */
  onMouseLeave: () => void;
};

/** 意图选项 */
type HoverIntentOptions = {
  /** 离开后延迟多久才收起（毫秒），默认 0 = 立刻；浮层要能移进去时传 `HOVER_LAYER_GRACE_MS` */
  closeDelay?: number;
};

/**
 * 跟踪某个元素是否正被指着。
 *
 * @param onEnter 进入的那一刻同步执行（可用来现场量宽）；不需要就别传
 * @param options 收起时机
 * @returns `[是否被指到, 目标元素的事件处理器, 浮层内容的事件处理器]`
 */
export const useHoverIntent = (onEnter?: () => void, options: HoverIntentOptions = {}) => {
  const { closeDelay = 0 } = options;
  const [active, setActive] = useState(false);
  /** 挂着的那次延迟收起；再次进入以最新一次为准 */
  const closeTimer = useRef<number | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  /** 卸载时不能把计时器留着，否则浮层消失之后还会回来改一次状态 */
  useEffect(() => cancelClose, [cancelClose]);

  const enter = useCallback(() => {
    cancelClose();
    onEnter?.();
    setActive(true);
  }, [cancelClose, onEnter]);

  const leave = useCallback(() => {
    if (closeDelay <= 0) {
      setActive(false);

      return;
    }

    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setActive(false);
    }, closeDelay);
  }, [cancelClose, closeDelay]);

  /** 进入浮层只撤销收起，不重跑 `onEnter`：那次测量属于目标元素，浮层里没有可量的新内容 */
  const enterLayer = useCallback(() => {
    cancelClose();
    setActive(true);
  }, [cancelClose]);

  const handlers: HoverIntentHandlers = {
    onBlur: leave,
    onFocus: enter,
    onMouseEnter: enter,
    onMouseLeave: leave,
  };

  const layerHandlers: HoverIntentLayerHandlers = {
    onMouseEnter: enterLayer,
    onMouseLeave: leave,
  };

  return [active, handlers, layerHandlers] as const;
};
