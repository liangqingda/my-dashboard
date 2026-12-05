import type { ReactNode } from 'react';

import type { SlideDirection } from '@/utils/motion-slide';

import type { PreviewContentSnapshot } from './utils/snapshot';

/** 换块舞台的入参 */
export type PreviewSwitchProps = {
  /** 这一块内容的稳定 id：只有它变了才播切换 */
  switchKey: string;
  /**
   * 当前序号：用来判方向——变大即「往后翻」，旧块向左、新块从右进。
   * 拿不到序号时按「往后翻」处理。
   */
  index?: number;
  /**
   * 这一层可切换条目的总数。首尾相接的列表（最后一个再往后回到第一个）必须给，
   * 否则序号从末尾跳回开头会被判成「往前翻」，动画方向反着走；不给就只按序号大小判。
   */
  count?: number;
  /**
   * 调用方明说的这一趟方向（`switchKey` 与目标一致才认）。只有两条时序号变化在
   * 「往后翻」与「往前翻」两种意图下完全一样，靠 `index` 与 `count` 判不出来——
   * 会首尾贯穿的两条列表必须由按下 / 点下的那一下把方向带过来。
   */
  direction?: PreviewSwitchDirection;
  /**
   * 是否允许播切换：弹窗关着 / 这一层还没亮出来时传 `false`，
   * 否则「从关到开」会被当成换了一块、在隐藏的框里白跑一趟。
   */
  enabled?: boolean;
  /** 舞台自己的布局类（撑满 / 比例框由调用方给） */
  className?: string;
  /**
   * 这一趟滑动的起止：`true` 在开始前回传；`false` 在滑动末段（收场前约 120ms）放过一次，
   * 收场时再兜一次。给「新内容还没到」的宿主用——比如 Markdown 正文，把 loading 压到滑动
   * 末段再出，换篇时既不会在滑动中闪转圈，也不会等滑完才空一拍。
   */
  onSwitchingChange?: (switching: boolean) => void;
  /** 当前这一块内容 */
  children: ReactNode;
};

/** 舞台往下传的那一份：`motion` 由外壳读设置后算好 */
export type PreviewSwitchStageProps = PreviewSwitchProps & {
  /** 这一趟要不要真的播（设置选了滑动、且没要求减少动效） */
  motion: boolean;
};

/** 调用方明说的方向：`switchKey` 是这一趟要换到的目标，方向只对得上这个目标时生效 */
export type PreviewSwitchDirection = {
  /** 目标块的 `switchKey`：对不上说明是上一趟留下的，不能拿来用 */
  switchKey: string;
  /** 这一趟往哪边翻 */
  direction: SlideDirection;
};

/** 一趟换块：方向 + 提交前拍下的内容快照 */
export type PreviewSwitchSlide = {
  /** 滑动方向 */
  direction: SlideDirection;
  /** 上一块的静态快照 */
  snapshot: PreviewContentSnapshot;
};
