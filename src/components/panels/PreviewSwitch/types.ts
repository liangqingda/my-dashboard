import type { ReactNode } from 'react';

import type { SlideDirection } from '@/utils/motion-slide';

import type { PreviewContentSnapshot } from './utils/snapshot';

/** 换块舞台的入参 */
export type PreviewSwitchProps = {
  /** 这一块内容的稳定 id：只有它变了才播切换 */
  switchKey: string;
  /**
   * 这一趟往哪边翻。**必须由触发动作给出**：按的是「下一个 / 下一张」就传 `next`，
   * 「上一个 / 上一张」传 `prev`。组件不再按序号大小猜——只有两条时序号变化在
   * 前后翻下完全一样，猜不出来；跳着点选时序号也说明不了意图。
   */
  direction: SlideDirection;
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
  /**
   * 引用层（临时看另一篇）换块时不走左右滑动：旧块原地淡出、新块原地淡入，
   * 不从打开点平移。由调用方在引用层传入，与设置里的滑动开关无关。
   */
  fade?: boolean;
};

/** 舞台往下传的那一份：`motion` 由外壳读设置后算好 */
export type PreviewSwitchStageProps = PreviewSwitchProps & {
  /** 这一趟要不要真的播（设置选了滑动、且没要求减少动效） */
  motion: boolean;
};

/** 一趟换块：方向 + 提交前拍下的内容快照 */
export type PreviewSwitchSlide = {
  /** 滑动方向 */
  direction: SlideDirection;
  /** 上一块的静态快照 */
  snapshot: PreviewContentSnapshot;
};
