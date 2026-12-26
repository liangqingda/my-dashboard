/**
 * 分组段体里的瓦片网格：按「一屏」贪婪铺——剩余空间够几行就摊几行，摊不下的下一行被下缘渐隐压住，
 * 再摆一条「展开」条（与技术笔记预览弹窗里代码块同一个意思：裁到边界、贴边渐隐、整条按钮摊开）。
 *
 * 裁切点按实测算，既不写死行数也不写死像素：段体铺在滚动视口里，一段最多占到「一屏」——
 * 视口可视高减去展开条要占的那点高度；屏幕越高摊得越多，窗口一改就重量。
 * 瓦片高度随列宽变（16:10 图源位 + 名称 + 补充信息），所以行按实测矩形归，不靠固定行高推算。
 * 内容本来就装得下时整块不裁，也不出那颗按钮。
 *
 * 网格排布（列宽基准、间距）仍归调用方那套网格类（`gridClassName`），这里只给裁切盒、渐隐与展开条。
 */

import type { CSSProperties } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@mantine/core';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { GroupTilesProps } from './types';

import styles from './index.scss';

/** 展开条连同它的上间距：裁切点要给这条留住，否则按钮被推到视口外 */
const TOGGLE_RESERVE = 40;

/** 被裁开的那一行露出不到这么多像素就干脆不露：一条细缝比看不见更闹心 */
const MIN_PREVIEW = 16;

/** 一屏里连这么多像素都不剩时就不裁了（窗口小到放不下一行）：整页自己滚更清楚 */
const MIN_CLIP = 120;

/** 后面还有别的组时给下一段段头留的高度：一屏的下沿能看见「下面还有一组」 */
const NEXT_SECTION_PEEK = 44;

/** 裁切盒：高度裁到哪、渐隐盖多高（渐隐正好盖住被裁开的那一截） */
type TileClip = {
  fade: number;
  height: number;
};

/** 一段最多摊「一屏」：找到最近的滚动容器，按它的可视高算 */
const findViewport = (from: HTMLElement): HTMLElement | null => {
  let node = from.parentElement;

  while (node !== null) {
    const { overflowY } = window.getComputedStyle(node);

    if ((overflowY === 'auto' || overflowY === 'scroll') && node.clientHeight > 0) {
      return node;
    }

    node = node.parentElement;
  }

  return null;
};

const GroupTiles = ({
  children,
  count,
  gridClassName,
  unit,
}: GroupTilesProps) => {
  const [expanded, setExpanded] = useState(false);
  /** null = 内容装得下，整块照常铺开、不出展开条 */
  const [clip, setClip] = useState<TileClip | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  /**
   * 量行与视口：行按每块瓦片的实测顶、底归（同行的块顶相同），裁切点取「一屏高 − 展开条」。
   * 观察网格（换列数、换字号）与滚动视口（窗口缩放、面板开合），外框的裁切不改网格排布，不会自激。
   */
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const grid = frame?.firstElementChild;

    if (!(grid instanceof HTMLElement)) {
      return undefined;
    }

    const measure = () => {
      const tiles = Array.from(grid.children);
      const base = grid.getBoundingClientRect().top;
      /** 逐块归行：不改入参数组，逐行折出新数组 */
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

      const viewport = findViewport(grid);
      /**
       * 这一段从段头往下占的地方（段头 + 段头与段体之间那段空隙）：一屏的预算要从这里起算，
       * 否则第一段的裁切点加展开条会整体顶出视口下沿，按钮得滚一下才看得见。
       */
      const section = grid.closest('section');
      const chrome =
        section === null
          ? 0
          : Math.max(
              Math.round(
                grid.getBoundingClientRect().top -
                  section.getBoundingClientRect().top,
              ),
              0,
            );
      /**
       * 一屏按视口的**内容区**算：`clientHeight` 含内边距，凹槽上下各 12px 的内边距若不算进来，
       * 展开条会正好压到视口下沿外面去。找不到滚动容器（整页在窗口里滚）时按窗口高估一档。
       */
      const viewportStyle =
        viewport === null ? null : window.getComputedStyle(viewport);
      const innerHeight =
        viewport === null || viewportStyle === null
          ? window.innerHeight - 120
          : viewport.clientHeight -
            (Number.parseFloat(viewportStyle.paddingTop) || 0) -
            (Number.parseFloat(viewportStyle.paddingBottom) || 0);
      /**
       * 后面还有别的组时，把下一段的段头也留进这一屏：一屏的下沿是「本段的展开条 + 下一段的段头」，
       * 用户一眼看得出下面还有组，而不是滚下去才发现。
       */
      const hasNextSection =
        section !== null && section.nextElementSibling !== null;
      const available = Math.max(
        innerHeight -
          chrome -
          TOGGLE_RESERVE -
          (hasNextSection ? NEXT_SECTION_PEEK : 0),
        0,
      );
      const contentBottom = rows.at(-1)?.bottom ?? 0;

      /** 装得下、或窗口小到连一行都放不进（不足一档）时都不裁，让整页自己滚 */
      if (contentBottom <= available || available < MIN_CLIP) {
        setClip((prev) => (prev === null ? prev : null));
        return;
      }

      /** 最后一行完整收在裁切点上方的底边：渐隐从这里起，盖住被裁开的那一行 */
      const lastFullBottom = rows.reduce(
        (bottom, row) =>
          row.bottom <= available ? Math.max(bottom, row.bottom) : bottom,
        0,
      );
      const partial = available - lastFullBottom;
      const height = partial < MIN_PREVIEW ? lastFullBottom : available;

      setClip((prev) =>
        prev !== null && prev.fade === height - lastFullBottom && prev.height === height
          ? prev
          : { fade: height - lastFullBottom, height },
      );
    };

    measure();

    const viewport = findViewport(grid);
    const observer = new ResizeObserver(measure);

    observer.observe(grid);

    if (viewport !== null) {
      observer.observe(viewport);
    }

    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
    /** 条目数变了要重量一次：块数没变、内容换了的情况由上面的观察兜住 */
  }, [count]);

  const clamped = !expanded && clip !== null;
  const frameStyle: CSSProperties | undefined = clamped
    ? { maxHeight: clip.height }
    : undefined;
  /** 渐隐盖住被裁开的那一截：从上缘透明渐到凹槽底色 */
  const fadeStyle: CSSProperties = { height: clip?.fade ?? 0 };

  return (
    <>
      <div
        className={cx(styles.frame, clamped && styles.clamped)}
        ref={frameRef}
        style={frameStyle}
      >
        <div className={gridClassName}>{children}</div>
        {clamped ? (
          <span aria-hidden className={styles.fade} style={fadeStyle} />
        ) : null}
      </div>
      {clip === null ? null : (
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
