/**
 * 分组段体里的瓦片网格：固定最多摊 `MAX_ROWS` 行，超出的部分由下缘渐隐压住，
 * 再摆一条「展开（共 N 条）」/「收起」（与技术笔记预览弹窗里代码块同一个意思：裁到边界、贴边渐隐、整条按钮摊开）。
 *
 * 裁切点按实测行数归：行按每块瓦片的实测顶、底归（同行的块顶相同），收在第 `MAX_ROWS` 行的底边；
 * 瓦片高度随列宽变，所以行按实测矩形归，不靠固定行高推算。内容本来就装得下时整块不裁，也不出那颗按钮。
 *
 * 最后一组不收：它下面是页尾，收起来只是白留一截空、再给一颗点了没处看的按钮；整块摊开，交给凹槽自己滚。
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

/** 段内最多摊几行：超出的行由渐隐盖住，下面摆展开条 */
const MAX_ROWS = 4;

/** 被裁开的那一行露出的比例：露头一行的一半多一点，提示下面还有内容 */
const PEEK_RATIO = 0.55;

/** 露出来的一截不到这么多像素就干脆不露：一条细缝比看不见更闹心 */
const MIN_PREVIEW = 16;

/**
 * 展开条的 hover 铺「凹槽面那档」的中性浅底：`subtle` 自带的 hover 是主色 light（整宽铺满像选中块），
 * 组件库的偏白 `--mantine-color-default-hover` 又比凹槽底还亮、整条亮带更抢眼，两档都不用。
 * 这条只能行内给——组件库把 `--button-*` 那组变量写在元素的行内样式上，类选择器压不过它。
 */
const TOGGLE_STYLE = {
  '--button-hover': 'var(--app-surface-subtle-hover)',
} as CSSProperties;

/** 裁切盒：高度裁到哪、渐隐盖多高（渐隐正好盖住被裁开的那一截） */
type TileClip = {
  fade: number;
  height: number;
};

/**
 * 后面还有没有可见的组（带高度、看得见的段）。
 * 最后一个组不收：它下面是页尾，收起来只是白留一截空 + 一颗点了没处看的按钮；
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
  const frameRef = useRef<HTMLDivElement>(null);

  /**
   * 量行与裁切点：行按每块瓦片的实测顶、底归，裁切点取第 `MAX_ROWS` 行的底边。
   * 观察网格（换列数、换字号），外框的裁切不改网格排布，不会自激。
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

      const section = grid.closest('section');
      /** 后面还有可见的组才收：末尾那组整块摊开，由页面 / 凹槽自己滚 */
      const followed = hasFollowingGroup(section);

      /** 最后一组不收：它下面就是页尾，收起只会白留一截空 + 一颗点了没处看的按钮 */
      if (!followed) {
        setClip((prev) => (prev === null ? prev : null));
        return;
      }

      const contentBottom = rows.length > 0 ? rows[rows.length - 1].bottom : 0;
      const lastFullRow = rows.length >= MAX_ROWS ? rows[MAX_ROWS - 1] : undefined;
      const lastFullBottom = lastFullRow ? lastFullRow.bottom : contentBottom;
      /** 下一行（第 MAX_ROWS+1 行）露头一行的一半多一点：可见高度按实测行高折比例，行高随列宽变也跟得上 */
      const peekRow = rows.length > MAX_ROWS ? rows[MAX_ROWS] : undefined;
      const available = peekRow
        ? peekRow.top + (peekRow.bottom - peekRow.top) * PEEK_RATIO
        : lastFullBottom;

      /** 装得下时整块不裁，不出按钮 */
      if (contentBottom <= available) {
        setClip((prev) => (prev === null ? prev : null));
        return;
      }

      /** 最后一行完整收在裁切点上方的底边：渐隐从这里起，盖住被裁开的那一行 */
      const clippedBottom = rows.reduce(
        (bottom, row) =>
          row.bottom <= available ? Math.max(bottom, row.bottom) : bottom,
        0,
      );
      const partial = available - clippedBottom;
      /** 露头不足 MIN_PREVIEW 就退回上一整行底，不露细缝 */
      const height = partial < MIN_PREVIEW ? clippedBottom : available;

      setClip((prev) =>
        prev !== null && prev.fade === height - clippedBottom && prev.height === height
          ? prev
          : { fade: height - clippedBottom, height },
      );
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(grid);

    return () => {
      observer.disconnect();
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
          style={TOGGLE_STYLE}
          variant="subtle"
        >
          {expanded ? '收起' : `展开（共 ${count} ${unit}）`}
        </Button>
      )}
    </>
  );
};

export default GroupTiles;
