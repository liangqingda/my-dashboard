/**
 * 网格骨架的块数：瓦片宽度可配，一行几列却由容器宽度决定，
 * 所以量容器再按「一行零两块」折算块数——给一个「一格一格在加载」的形状就够，
 * 不铺满一屏（铺满是真数据的领地），也不按真实数据量给（见 `docs/loading-states.md`）。
 *
 * 量的是 `clientWidth`（布局宽度），不是 `getBoundingClientRect`：网格在滚动区里可能带视觉缩放，
 * 布局宽度才对应 CSS 折列的结果；宽度没变时不写回状态，拖动窗口时观察器每帧回调也不抖。
 *
 * 为什么单独一个 hook：这段只有「量宽度 → 折算块数」一件事；两个网格（集合网格、文件页网格）
 * 共用同一份口径，块数公式不要各写一份。
 */

import type { RefObject } from 'react';
import { useEffect, useState } from 'react';

/** 骨架只铺一行，再零出两块：给一个「一整行在加载」的形状就够，不铺满 */
const SKELETON_ROWS = 1;
const SKELETON_SPILL = 2;

/** 容器宽度还没量到（首帧 / 未挂载）时先给的块数，避免一盏骨架都不出 */
const FALLBACK_COUNT = 6;

type SkeletonTileCountOptions = {
  /** 网格容器：量它的 `clientWidth` 算一行几列 */
  targetRef: RefObject<HTMLElement | null>;
  /** 骨架是否可能出现在这一帧；false 时不挂观察器（如文件页骨架未启用时容器不在树上） */
  enabled?: boolean;
  /** 单个瓦片的最小宽度：与网格 `minmax` 的档位一致 */
  minTileWidth?: number;
  /** 列间距：与网格 `gap` 的列间距一致（不计行间距） */
  columnGap?: number;
};

/** 宽度 → 块数：宽度 0 说明还没量到，回落到保底数 */
const tileCountFor = (
  width: number,
  minTileWidth: number,
  columnGap: number,
): number => {
  if (width <= 0) {
    return FALLBACK_COUNT;
  }

  const columns = Math.max(
    1,
    Math.floor((width + columnGap) / (minTileWidth + columnGap)),
  );

  return columns * SKELETON_ROWS + SKELETON_SPILL;
};

export const useSkeletonTileCount = ({
  targetRef,
  enabled = true,
  minTileWidth = 180,
  columnGap = 12,
}: SkeletonTileCountOptions): number => {
  const [count, setCount] = useState(FALLBACK_COUNT);

  useEffect(() => {
    const target = enabled ? targetRef.current : null;

    if (target === null) {
      return;
    }

    const measure = () => {
      const next = tileCountFor(
        target.clientWidth,
        minTileWidth,
        columnGap,
      );

      setCount((previous) => (previous === next ? previous : next));
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(target);

    return () => observer.disconnect();
  }, [columnGap, enabled, minTileWidth, targetRef]);

  return count;
};
