/**
 * 面板右边缘的拖拽机制：拖右边缘改宽度、拖到接近左边算收起，按下后没有位移就是「点了一下边缘」。
 *
 * 只负责手势与提交口径，宽度的存储与怎么落到界面上都归调用方：预览弹窗的目录列把预览宽度存进
 * 本地 state、逐帧重渲染那一列；主导航列把预览宽度直接写进 AppShell 的 CSS 变量，不逐帧重渲染整个
 * 外壳。所以这里不持有宽度 state，只暴露 `dragging`（拖动中要关掉宽度过渡）与可直接铺在元素上的
 * 事件属性。
 *
 * 回调与量宽函数放进 ref：一次拖拽从按下持续到松手，期间可能已经重新渲染，执行的是最新一次渲染
 * 给的那套；用闭包里的旧值会把「松手前刚切过的收起态」算错。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';

/** 一次拖拽的起点：指针位移都相对它换算，松手时才落一次结果 */
type DragOrigin = {
  /** 认领这次拖拽的指针 id：多指触摸时只跟第一根手指 */
  pointerId: number;
  /** 按下时的指针横坐标 */
  startX: number;
  /** 按下时的面板宽度 */
  startWidth: number;
  /** 这次拖拽允许的最大宽度（按下时算好，拖动中不再重算） */
  maxWidth: number;
  /** 按下后是否真的拖动过：没动就是「点了边缘一下」 */
  moved: boolean;
};

/** 拖动期间临时锁在 body 上的光标与选区样式，松手 / 卸载时原样还原 */
type BodyStyleSnapshot = {
  /** 原来的光标 */
  cursor: string;
  /** 原来的文本选中行为 */
  userSelect: string;
  /** WebKit 前缀的文本选中行为（Safari 要单独设置） */
  webkitUserSelect: string;
};

/** 指针位移小于这一档算「点」不算「拖」，免得点边缘时手抖变成拖拽 */
const CLICK_SLOP = 4;

/**
 * 按可用宽度算面板的最大宽度：固定上限之外再按比例封顶，容器窄时面板不吃掉正文。
 *
 * @param available 面板可用的总宽度（容器或视口，px；未知时传 0）
 * @param maxWidth 固定上限
 * @param minWidth 固定下限：比例算出来比它还小也按它，别让窄容器把面板压到不可用
 * @param ratio 最多占可用宽度的比例
 */
export const clampPanelMaxWidth = ({
  available,
  maxWidth,
  minWidth,
  ratio,
}: {
  available: number;
  maxWidth: number;
  minWidth: number;
  ratio: number;
}): number => {
  const byRatio =
    available > 0 ? Math.round(available * ratio) : maxWidth;

  return Math.max(minWidth, Math.min(maxWidth, byRatio));
};

/** 面板宽度偏好：收起时仍记住展开过的宽度，点窄轨能还原回去 */
export type PanelWidthPreference = {
  /** 展开时的宽度（px）；`null` 表示还没拖过，用调用方给的默认宽度 */
  width: number | null;
  /** 是否收起（宽度归零，只留边缘一条窄轨） */
  collapsed: boolean;
};

/** 可直接铺在拖动条上的事件属性 */
export type PanelResizeHandlers = {
  /** 键盘：← / → 微调，Enter / 空格在展开与收起之间对切 */
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  /** 指针被系统取消：撤掉预览，不对切也不落宽度 */
  onPointerCancel: (event: PointerEvent<HTMLDivElement>) => void;
  /** 按下：认领指针并进入拖拽 */
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  /** 拖动：按相对按下点的位移算宽度 */
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  /** 松手：没拖动算点击，拖动过就落一次宽度 */
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
};

/** 拖拽改宽所需的全部外部口径 */
export type PanelResizeOptions = {
  /** 当前是否收起（决定点击是收起还是展开、键盘右移从哪起步） */
  collapsed: boolean;
  /** 拖到这一档以下就认定收起 */
  collapseWidth: number;
  /** 没拖过 / 收起时的基准宽度（点击还原与键盘右移都从它起） */
  defaultWidth: number;
  /** 键盘微调（← / →）一次的步长 */
  keyboardStep: number;
  /** 算一次拖拽的宽度上限（调用方按容器或视口算好，按下时只取一次） */
  measureMaxWidth: () => number;
  /** 量面板当前渲染宽度（收起时为 0） */
  measureWidth: () => number;
  /**
   * 真实拖拽过的最小宽度：点一下边缘要收起时，当前宽度不到它（还在默认档 / 过渡途中），
   * 就改用记住的展开宽度，别把临时的窄宽度存成下次还原值。
   */
  minWidth: number;
  /**
   * 松手 / 对切 / 键盘微调时落一次偏好。
   * 调用方在这里负责把自己那份预览状态清掉（本 hook 不会在松手时再回调 `onPreview(null)`）。
   */
  onCommit: (next: PanelWidthPreference) => void;
  /** 拖动中把预览宽度应用到视图；指针被取消时传 `null`，表示撤掉预览、回到偏好 */
  onPreview: (width: number | null) => void;
  /** 当前展开时的宽度偏好（收起时也保留着，供窄轨还原） */
  width: number | null;
};

/**
 * 管理面板边缘的拖拽与点击对切。
 *
 * @returns `dragging` 是否正在拖拽；`handleProps` 铺在 `role="separator"` 的拖动条上
 */
export const usePanelResize = (options: PanelResizeOptions) => {
  const [dragging, setDragging] = useState(false);
  const optionsRef = useRef(options);
  const originRef = useRef<DragOrigin | null>(null);
  const dragWidthRef = useRef<number | null>(null);
  const bodyStyleRef = useRef<BodyStyleSnapshot | null>(null);

  useEffect(() => {
    optionsRef.current = options;
  });

  /** 拖出拖动条热区后仍保持 col-resize 光标、不选中沿途文字 */
  const lockBodyStyle = () => {
    if (bodyStyleRef.current !== null) {
      return;
    }

    bodyStyleRef.current = {
      cursor: document.body.style.cursor,
      userSelect: document.body.style.userSelect,
      webkitUserSelect: document.body.style.getPropertyValue('-webkit-user-select'),
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.body.style.setProperty('-webkit-user-select', 'none');
  };

  const unlockBodyStyle = useCallback(() => {
    const snapshot = bodyStyleRef.current;

    if (snapshot === null) {
      return;
    }

    bodyStyleRef.current = null;
    document.body.style.cursor = snapshot.cursor;
    document.body.style.userSelect = snapshot.userSelect;

    if (snapshot.webkitUserSelect === '') {
      document.body.style.removeProperty('-webkit-user-select');
    } else {
      document.body.style.setProperty(
        '-webkit-user-select',
        snapshot.webkitUserSelect,
      );
    }
  }, []);

  /* 拖拽中途卸载（例如 Esc 关掉了弹窗）也要把 body 样式还原，不能把「不能选字」留在页面上 */
  useEffect(() => unlockBodyStyle, [unlockBodyStyle]);

  /** 落一次宽度；落到收起档时保留原来的展开宽度，供窄轨还原 */
  const commitWidth = (nextWidth: number) => {
    const { current } = optionsRef;

    current.onCommit(
      nextWidth < current.collapseWidth
        ? { collapsed: true, width: current.width }
        : { collapsed: false, width: nextWidth },
    );
  };

  /** 点一下边缘（没拖动）：展开态收起、收起态还原，两者对切 */
  const toggleCollapsed = () => {
    const { current } = optionsRef;

    if (current.collapsed) {
      current.onCommit({ collapsed: false, width: current.width });

      return;
    }

    const rendered = Math.round(current.measureWidth());
    const restored =
      rendered >= current.minWidth
        ? rendered
        : (current.width ?? current.defaultWidth);

    current.onCommit({ collapsed: true, width: restored });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    const { current } = optionsRef;
    const startWidth = Math.round(current.measureWidth());

    originRef.current = {
      maxWidth: current.measureMaxWidth(),
      moved: false,
      pointerId: event.pointerId,
      startWidth,
      startX: event.clientX,
    };
    dragWidthRef.current = startWidth;
    setDragging(true);
    lockBodyStyle();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    current.onPreview(startWidth);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const origin = originRef.current;

    if (origin === null || origin.pointerId !== event.pointerId) {
      return;
    }

    const offset = event.clientX - origin.startX;

    if (Math.abs(offset) >= CLICK_SLOP) {
      origin.moved = true;
    }

    const next = Math.round(
      Math.min(
        Math.max(origin.startWidth + offset, 0),
        Math.max(origin.maxWidth, 0),
      ),
    );

    dragWidthRef.current = next;
    optionsRef.current.onPreview(next);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const origin = originRef.current;

    if (origin === null || origin.pointerId !== event.pointerId) {
      return;
    }

    originRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    unlockBodyStyle();
    setDragging(false);

    const next = dragWidthRef.current;

    dragWidthRef.current = null;

    if (next === null) {
      return;
    }

    /* 没拖动就是点了一下边缘：展开 / 收起对切，不走拖拽落宽 */
    if (!origin.moved) {
      toggleCollapsed();

      return;
    }

    commitWidth(next);
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const origin = originRef.current;

    if (origin === null || origin.pointerId !== event.pointerId) {
      return;
    }

    originRef.current = null;
    dragWidthRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    unlockBodyStyle();
    setDragging(false);
    optionsRef.current.onPreview(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { current } = optionsRef;

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      commitWidth(Math.round(current.measureWidth()) - current.keyboardStep);

      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();

      /* 收起时从上次的宽度接着往右长，而不是从 0 一格格挪 */
      const base = current.collapsed
        ? (current.width ?? current.defaultWidth)
        : Math.round(current.measureWidth());

      commitWidth(
        Math.min(base + current.keyboardStep, current.measureMaxWidth()),
      );

      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleCollapsed();
    }
  };

  return {
    /** 是否正在拖拽：期间调用方要关掉宽度过渡，宽度直接跟指针 */
    dragging,
    /** 拖动条（收起时承担「展开窄轨」）的事件属性 */
    handleProps: {
      onKeyDown: handleKeyDown,
      onPointerCancel: handlePointerCancel,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
    },
  };
};
