/**
 * 「自己那条」的锚点：弹窗打开（或从程序坞接回）那一刻正在播的那一条。
 *
 * 翻到列表里别的视频时，锚点这一支的解码器不卸载，只藏起来、停住；切回来直接接着看，
 * 不重新解元数据、不重读 Range（换片重挂丢的正是这些）。列表里别的视频仍每次换一支新的——
 * 它们本来就得读一遍，只有锚点不必。
 *
 * 这里只管「谁算锚点、此刻可见的是不是它」；两支元素的 ref 归容器持有，
 * 可见的那支才把容器的 `videoRef` 挂上去（换支时 React 先摘后挂，最终落在新的那支上）。
 */

import { useState } from 'react';

/** 只需要 id：判断锚点还在不在条目表里（删掉之后不该再留着它的解码器） */
type AnchorItemRef = { id: string };

/** 入参 */
export type UseAnchorPlayerOptions = {
  /** 当前在播的条目 id；null 表示还没选中 */
  activeItemId: string | null;
  /** 条目表 */
  items: readonly AnchorItemRef[];
  /** 弹窗是否开着：每次打开都重新定锚点 */
  opened: boolean;
};

/** 出参 */
export type UseAnchorPlayerResult = {
  /** 锚点条目 id；null 表示还没有锚点（按单支播放器的老路径走） */
  id: string | null;
  /** 锚点那支是否就是当前可见的那一支 */
  visible: boolean;
};

/**
 * 管理锚点条目的定与换。
 *
 * @param options 当前条目、条目表与开关状态
 */
export const useAnchorPlayer = ({
  activeItemId,
  items,
  opened,
}: UseAnchorPlayerOptions): UseAnchorPlayerResult => {
  const [anchorId, setAnchorId] = useState<string | null>(() =>
    opened ? activeItemId : null,
  );
  const [wasOpened, setWasOpened] = useState(opened);

  /*
   * 打开那一刻定锚点：文件页是刚点开的那条，程序坞窗是从停泊接回的自己那条。
   * 按上一轮 `opened` 校正（React 官方「按 prop 调整 state」写法），不走 effect——
   * 走 effect 会晚一帧，那一帧两支播放器都按「没有锚点」重排一次。
   */
  if (opened !== wasOpened) {
    setWasOpened(opened);

    if (opened) {
      setAnchorId(activeItemId);
    }
  }

  /** 锚点还在条目表里（被删掉 / 换目录后就该放手，别再留着那支解码器） */
  const hasAnchor =
    anchorId !== null && items.some((item) => item.id === anchorId);

  return {
    id: anchorId,
    visible: hasAnchor && anchorId === activeItemId,
  };
};
