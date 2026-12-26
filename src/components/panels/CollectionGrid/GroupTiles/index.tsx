/**
 * 分组段里的瓦片网格：一进来最多摊两行，超过就在下缘压一道渐隐、再摆一条「展开」条——
 * 与技术笔记预览弹窗里代码块的收法同一套（裁到上限行数、贴裁切边渐隐、整条按钮摊开）。
 *
 * 裁切高度按实测算，不写死：瓦片高度随列宽变（16:10 图源位 + 名称 + 补充信息），
 * 列宽又由容器宽度折。这里量出每行最低的底边，裁到第 `rowLimit` 行的底；
 * 列数变化（窗口缩放、字体度量变化）由 ResizeObserver 重算。行数没超过上限时整块不裁，也不出那颗按钮。
 *
 * 网格排布（列宽基准、间距）仍归调用方的 `.tileGrid`，这里只给裁切盒、渐隐与展开条。
 */

import type { CSSProperties } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@mantine/core';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { GroupTilesProps } from './types';

import styles from './index.scss';

/** 默认先摊两行：组多、条目多的页（程序坞页、笔记页）也不至于一进页面就铺出一长条 */
const DEFAULT_ROW_LIMIT = 2;

const GroupTiles = ({
  children,
  count,
  gridClassName,
  rowLimit = DEFAULT_ROW_LIMIT,
  unit,
}: GroupTilesProps) => {
  const [expanded, setExpanded] = useState(false);
  /** 裁切高度（px）：null = 行数没超过上限，整块照常铺开、不出展开条 */
  const [clipHeight, setClipHeight] = useState<number | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  /**
   * 量行：同一行的瓦片顶边相同（网格按行铺），只记每行最低的底边。
   * 观察的是网格本身：换列数、换字号都会让它改尺寸，而外框的裁切不改网格自身的排版，不会自激。
   */
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const grid = frame?.firstElementChild;

    if (!(grid instanceof HTMLElement)) {
      return undefined;
    }

    const measure = () => {
      const tiles = Array.from(grid.children);

      if (tiles.length === 0) {
        setClipHeight(null);
        return;
      }

      const base = grid.getBoundingClientRect().top;
      /** 逐块归行：同行的块顶相同（网格按行铺），只留每行最低的底边；不改入参数组，逐行折出新数组 */
      const rows = tiles.reduce<{ bottom: number; top: number }[]>((acc, tile) => {
        const rect = tile.getBoundingClientRect();
        const top = Math.round(rect.top - base);
        const bottom = Math.round(rect.bottom - base);
        const last = acc.at(-1);

        if (last !== undefined && last.top === top) {
          return [...acc.slice(0, -1), { bottom: Math.max(last.bottom, bottom), top }];
        }

        return [...acc, { bottom, top }];
      }, []);

      const cutRow = rows.at(rowLimit - 1);

      setClipHeight(rows.length > rowLimit && cutRow !== undefined ? cutRow.bottom : null);
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(grid);

    return () => {
      observer.disconnect();
    };
    /** 条目数变了要重量一次：块数没变、内容换了的情况由上面的观察兜住 */
  }, [count, rowLimit]);

  const clamped = !expanded && clipHeight !== null;
  const frameStyle: CSSProperties | undefined = clamped
    ? { maxHeight: clipHeight }
    : undefined;

  return (
    <>
      <div
        className={cx(styles.frame, clamped && styles.clamped)}
        ref={frameRef}
        style={frameStyle}
      >
        <div className={gridClassName}>{children}</div>
        {clamped ? <span aria-hidden className={styles.fade} /> : null}
      </div>
      {clipHeight === null ? null : (
        <Button
          aria-expanded={expanded}
          className={styles.toggle}
          fullWidth
          leftSection={
            expanded ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
          }
          onClick={() => {
            setExpanded((value) => !value);
          }}
          size="compact-xs"
          variant="subtle"
        >
          {expanded ? '收起' : `展开（共 ${count} ${unit}）`}
        </Button>
      )}
    </>
  );
};

export default GroupTiles;
