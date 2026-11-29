/**
 * 标题目录 sidebar 的可拖拽宽度：拖右边缘改宽度，拖到接近左边就收起；点一下边缘在
 * 展开 / 收起之间对切。
 *
 * 手势、点击与拖动的区分、松手落宽的规则在 `@/hooks/usePanelResize`（与页面主导航列共用同一套），
 * 这里只负责这一列的口径：收起不是「删掉这一列」——右边缘留一条贴住正文的窄轨，点它（或往右拖）
 * 能还原上次的宽度。宽度与收起状态和全屏一样记在 localStorage 的偏好对象里（命名空间由调用方给，
 * 主预览与两种子预览各一份），换篇 / 重开 / 刷新都保持。
 *
 * 拖动过程只改本地 state（这一列很小，逐帧重渲染得起），松手才写存储——逐帧写 localStorage 是
 * 同步 I/O，拖动会卡。
 *
 * 窄屏（≤720px）目录是一条横带，拖动条与收起偏好都不生效；这一层不额外判断，由 CSS 与
 * `OutlineNav` 的 `hidden` 一起兜住。
 */

import { useState } from 'react';
import type { RefObject } from 'react';

import { clampPanelMaxWidth, usePanelResize } from '@/hooks/usePanelResize';
import { useStoredField } from '@/hooks/useStoredField';
import type { PanelWidthPreference } from '@/hooks/usePanelResize';
import type { StoredFieldCodec } from '@/utils/local-storage';

import {
  DEFAULT_OUTLINE_WIDTH_PREFERENCE,
  OUTLINE_COLLAPSE_WIDTH,
  OUTLINE_KEYBOARD_STEP,
  OUTLINE_MAX_RATIO,
  OUTLINE_MAX_WIDTH,
  OUTLINE_MIN_WIDTH,
  OUTLINE_WIDTH_FIELD,
} from '../constants';

/**
 * 宽度偏好的编解码：读回来时校验类型并夹回允许区间，
 * 存储被手工改坏或塞进离谱数值时回落默认，不让脏值决定布局。
 */
const OUTLINE_WIDTH_CODEC: StoredFieldCodec<PanelWidthPreference> = {
  decode: (value) => {
    if (typeof value !== 'object' || value === null) {
      return DEFAULT_OUTLINE_WIDTH_PREFERENCE;
    }

    const { collapsed, width } = value as {
      collapsed?: unknown;
      width?: unknown;
    };
    const storedWidth =
      typeof width === 'number' && Number.isFinite(width)
        ? Math.min(
            Math.max(Math.round(width), OUTLINE_MIN_WIDTH),
            OUTLINE_MAX_WIDTH,
          )
        : null;

    return { width: storedWidth, collapsed: collapsed === true };
  },
  encode: (preference) => preference,
};

/**
 * 按工作区可用宽度算上限：固定上限之外再按比例封顶，屏幕窄时目录不吃掉正文。
 *
 * @param available 目录所在工作区的宽度（px）
 */
const clampMaxWidth = (available: number): number =>
  clampPanelMaxWidth({
    available,
    maxWidth: OUTLINE_MAX_WIDTH,
    minWidth: OUTLINE_MIN_WIDTH,
    ratio: OUTLINE_MAX_RATIO,
  });

/**
 * 管理目录宽度与收起状态。
 *
 * @param navRef 目录列的 ref，用来量当前宽度与工作区宽度
 * @param storageKey 这层预览的偏好命名空间（主预览与两种子预览各记各的宽度）
 * @returns 生效宽度（`null` 表示用 CSS 默认）、是否收起，以及拖动条的事件属性
 */
export const useOutlineWidth = (
  navRef: RefObject<HTMLDivElement | null>,
  storageKey: string,
) => {
  const [preference, setPreference] = useStoredField<PanelWidthPreference>(
    storageKey,
    OUTLINE_WIDTH_FIELD,
    OUTLINE_WIDTH_CODEC,
  );
  /** 拖动中的临时宽度：松手才落存储，避免逐帧写盘 */
  const [dragWidth, setDragWidth] = useState<number | null>(null);

  const measureWidth = () =>
    Math.round(navRef.current?.getBoundingClientRect().width ?? 0);

  const measureMaxWidth = () =>
    clampMaxWidth(navRef.current?.parentElement?.clientWidth ?? 0);

  const { dragging, handleProps } = usePanelResize({
    collapsed: preference.collapsed,
    collapseWidth: OUTLINE_COLLAPSE_WIDTH,
    defaultWidth: OUTLINE_MIN_WIDTH,
    keyboardStep: OUTLINE_KEYBOARD_STEP,
    measureMaxWidth,
    measureWidth,
    minWidth: OUTLINE_MIN_WIDTH,
    onCommit: (next) => {
      setDragWidth(null);
      setPreference(next);
    },
    onPreview: setDragWidth,
    width: preference.width,
  });

  /** 生效宽度：拖动中跟着指针、平时用存下来的偏好，`null` 时交给 CSS 默认值 */
  const width = dragWidth ?? preference.width;
  /** 拖动过程中就已经按「会收起」显示，松手只是把这个结果存下来 */
  const collapsed =
    dragWidth === null
      ? preference.collapsed
      : dragWidth < OUTLINE_COLLAPSE_WIDTH;

  return {
    /** 生效宽度；`null` 时目录用 CSS 默认宽度 */
    width,
    /** 是否收起（只留右边缘那条窄轨） */
    collapsed,
    /** 是否正在拖拽：期间关掉宽度过渡，列宽跟指针实时走 */
    dragging,
    /** 拖动条（收起时承担「展开窄轨」）的事件属性 */
    handleProps,
  };
};
