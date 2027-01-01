/**
 * 选集弹层的契约：列当前目录的全部视频，高亮正在播的一条，点选交回调用方。
 * 开合状态归弹窗（列表快捷键 `L` 与「弹层开着时控制栏不收起」都读它），这里只接按钮与点选；
 * 条目与高亮由调用方给。
 */

import type { PreviewItem } from '@/components/panels/PreviewItemList/types';

/** 选集弹层入参 */
export type VideoEpisodeMenuProps = {
  /** 当前目录里的视频（顺序即翻篇顺序）；架恢复窗可能是架条目格子 */
  items: readonly PreviewItem[];
  /** 正在播放的条目 id */
  activeId: string;
  /** 点选某一条 */
  onSelect: (id: string) => void;
  /** 弹层是否展开：由弹窗持有 */
  opened: boolean;
  /** 开合回写：上层据此判断「有没有弹层开着」，点画面时只收弹层、不切播放 */
  onChangeOpened: (opened: boolean) => void;
  /** 条目省略 tip 固定深底浅字、不随主题反转 */
  tipDark?: boolean;
  /** 弹层层级：置物架窗口层级更高时由调用方抬高 */
  zIndex?: number;
};
