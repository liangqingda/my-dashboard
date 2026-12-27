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

/**
 * 页面下沿留白：内容区离窗口底还有一截（页面自身的内边距），再把这一截算进一屏，
 * 页面就永远比窗口高一点点——文档级滚动条会一直挂着，且凹槽是内容撑高的，量它自己的底边会自激。
 * 12 是页面内边距，另 8 兜住亚像素与滚动条判定。
 */
const PAGE_BOTTOM_INSET = 16;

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

/**
 * 后面还有没有可见的组（带高度、看得见的段）。
 * 最后一个组不收：它下面是页尾，收起来只是白留一屏空、再给一颗点了没处看的按钮；
 * 组被页内的占位空块隔开也算，只看有没有下一段真内容。
 */
const hasFollowingGroup = (section: Element | null): boolean => {
  let node = section?.nextElementSibling ?? null;

  while (node !== null) {
    if (
      node instanceof HTMLElement &&
      node.tagName === 'SECTION' &&
      node.getBoundingClientRect().height > 0
    ) {
      return true;
    }

    node = node.nextElementSibling;
  }

  return false;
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
      const gridTop = grid.getBoundingClientRect().top;
      const section = grid.closest('section');
      /** 段头那一行（段名 + 段头下内边距）：按整屏算时要从一屏里扣掉它 */
      const sectionTop = section?.getBoundingClientRect().top ?? gridTop;
      const chrome = Math.max(Math.round(gridTop - sectionTop), 0);
      /** 后面还有可见的组才需要收：末尾那组整块摊开，由页面 / 凹槽自己滚 */
      const followed = hasFollowingGroup(section);

      /** 最后一组不收：它下面就是页尾，收起只会白留一屏空 + 一颗点了没处看的按钮 */
      if (!followed) {
        setClip((prev) => (prev === null ? prev : null));
        return;
      }

      /**
       * 一段能占多高：
       *
       * - 容器可见范围只取**矩形与窗口的交集**。站内骨架是 `min-height: 100vh` 撑的，凹槽会随内容长高、
       *   滚动其实落在页面这一级，这时 `clientHeight` 等于整段内容高——拿它当一屏等于没裁，展开条被推到几屏之外。
       * - 本段落在屏幕上半部时，直接按「这段此刻在屏幕上还能占多少」（可见底 − 网格顶）算，不留白：
       *   裁切点加展开条正好收进可视区，按钮不用滚就看得见，下面也不多出一截空。
       * - 落在下半部的段按整屏算（一屏 − 段头），滚到它时正好铺满一屏。
       * - 再扣展开条要占的高度，以及下一组段头那一行（走到这里就说明后面还有可见的组）。
       *
       * 找不到滚动容器（整页在窗口里滚）时按窗口高估一档。
       */
      const available = (() => {
        if (viewport === null) {
          return Math.max(
            window.innerHeight - 120 - chrome - TOGGLE_RESERVE - NEXT_SECTION_PEEK,
            0,
          );
        }

        const rect = viewport.getBoundingClientRect();
        const style = window.getComputedStyle(viewport);
        const padTop = Number.parseFloat(style.paddingTop) || 0;
        const padBottom = Number.parseFloat(style.paddingBottom) || 0;
        /** 容器内容区在屏幕上能看见的那一段 */
        const visibleTop = Math.max(rect.top, 0) + padTop;
        /**
         * 底边取「容器可见底」与「窗口底」里更靠上的那条：这一段的裁切点必须落在容器里，
         * 否则展开条会被推到凹槽外（实测比凹槽底多出 16px，按钮压到页面留白上）。
         * 再减掉容器自己的下内边距，才是内容区真正收得住的地方。
         */
        const visibleBottom =
          Math.min(rect.bottom, window.innerHeight - PAGE_BOTTOM_INSET) - padBottom;
        const oneScreen = Math.max(visibleBottom - visibleTop, 0);
        /** 本段起点落在屏幕上半部：这时按「这一段此刻还能占多少」精算，多出来的横向不浪费 */
        const leadIn = Math.max(sectionTop - visibleTop, 0);
        const room =
          leadIn < oneScreen / 2
            ? Math.min(visibleBottom - gridTop, Math.max(oneScreen - chrome, 0))
            : Math.max(oneScreen - chrome, 0);

        return Math.max(room - TOGGLE_RESERVE - NEXT_SECTION_PEEK, 0);
      })();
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
