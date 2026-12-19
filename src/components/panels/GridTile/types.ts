/**
 * 网格瓦片的入参：文件夹 / 文件 / 应用 / 笔记条目共用一套外壳。
 *
 * 外壳负责版式与状态（16:10 图源盒、名称两行、hover 底色与放大、玻璃层与操作组的显隐、
 * 拖拽 / 落点 / 待拖拽 / 搬家的态样），图源与文案由调用方按自己的数据给。
 */

import type { MantineColor } from '@mantine/core';
import type {
  ButtonHTMLAttributes,
  ComponentPropsWithoutRef,
  ReactNode,
  Ref,
} from 'react';

/** 瓦片当前处在哪种交互状态：与文件页拖拽、待拖拽区、搬家进度同一套口径 */
export type GridTileState = {
  /** 正在被拖拽 */
  dragging?: boolean;
  /** 拖拽悬停在它上面（可接住） */
  dropActive?: boolean;
  /** 它是禁止落点（自己在待拖拽区里） */
  dropBlocked?: boolean;
  /** 正往它里面搬 */
  moving?: boolean;
  /** 已在待拖拽区里 */
  pending?: boolean;
};

/**
 * 图源盒形态：
 * - `fill`：铺满瓦片宽度、16:10（缩略图 / 大图标，同排瓦片下方的名称才齐平）
 * - `square`：96 的正方形（播放器图标这类方形图源）
 * - `compact`：宽高随图标自己的尺寸（分类图标、应用目录的图标位）
 * - `none`：不套盒子，图源直接排在名称上方（应用图标这类自己带尺寸的）
 */
export type GridTileMediaBox = 'fill' | 'square' | 'compact' | 'none';

/** 名称下一行补充信息的色调：文件夹计数用强调色，其余用弱化色 */
export type GridTileMetaTone = 'muted' | 'accent';

/**
 * 末行状态徽标：文案 + 语义色。颜色取 `docs/badge.md` 的 tag 色板，不传走默认中性灰；
 * 组件内部统一渲染成 `Badge`，调用方只给文案与语义，不自己拼胶囊。
 */
export type GridTileTag = {
  /** 徽标文案（已归档 / 已掌握 / 学习中 这类） */
  label: string;
  /** 语义色；不传走默认中性 `gray` */
  color?: MantineColor;
};

/** 网格瓦片的入参 */
export type GridTileProps = {
  /** 名称：两行封顶（图源收成小方盒时可放宽），放不下尾部省略、悬停给全文 */
  label: string;
  /** 名称行数上限，默认 2 */
  labelLines?: 2 | 4;
  /** 图源：图标、缩略图这类 */
  media: ReactNode;
  /** 图源盒形态，默认 `fill` */
  mediaBox?: GridTileMediaBox;
  /** 名称下的一行补充信息：条目数 / 体积 / 更新时间 */
  meta?: ReactNode;
  /** 补充信息的色调，默认弱化 */
  metaTone?: GridTileMetaTone;
  /**
   * 末行的状态徽标（已归档 / 已掌握 / 学习中 这类）：**排在 `meta` 之后**，两者都在时中间隔一条
   * 短竖线（`TileMetaDivider`）。传文案与语义色，外壳统一渲染成 `Badge`；不传就没有。
   */
  tag?: GridTileTag;
  /** 盖在整格上的层（玻璃遮罩这类），由调用方给本体 */
  overlay?: ReactNode;
  /** 落点提示这类浮在瓦片上沿的一句文案 */
  hint?: ReactNode;
  /** 瓦片下沿的进度条这类 */
  footer?: ReactNode;
  /** hover 才浮出的操作组（定位与排布归操作组自己） */
  actions?: ReactNode;
  /** 整格可点时的打开动作；不传就是不可点的展示格 */
  onOpen?: () => void;
  /** 可点瓦片的按钮语义；不传用名称兜底 */
  ariaLabel?: string;
  /** 禁用可点瓦片（打开中这类） */
  disabled?: boolean;
  /** 打开按钮的 ref：外部 Tooltip 要拿它当目标时传 */
  buttonRef?: Ref<HTMLButtonElement>;
  /** 打开按钮的额外属性（悬停意图、其它事件） */
  buttonProps?: Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'children' | 'className' | 'disabled' | 'onClick' | 'type'
  >;
  /** 外层的额外属性：拖拽事件、`data-*`、鼠标进入这类 */
  containerProps?: Omit<ComponentPropsWithoutRef<'div'>, 'ref'> & {
    [dataAttribute: `data-${string}`]: string | undefined;
  };
  /** 交互状态：渲染成外层的态样 */
  state?: GridTileState;
  /** 关掉名称截断后的全文提示（设置里关了提示时） */
  tipOff?: boolean;
};
