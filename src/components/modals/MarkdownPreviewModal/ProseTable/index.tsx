/**
 * 预览弹窗里 GFM 表格的排版增量：fixed 布局、单元格最多两行、超出尾部省略，
 * 被截断时 hover / 键盘聚焦弹全量（行内代码 / 链接原样进 tip）。
 *
 * `FreeMarkdown` 只渲染节点、不管排版，这里通过它的 `components` 覆盖 `table` / `tr` / `td` / `th`：
 * `table` 包一层横向滚动槽并按各列文字长度比例分配列宽（colgroup），`tr` 只给基础信息表里的
 * 记录 ID 行的值格挂复制按钮，`td` / `th` 把单元格节点交给 `FreeTruncatedText` 的富内容档
 * （数据格两行 end 省略、表头单行，截断判断与 tip 都归它）。渲染栈（插件表）仍锁在 `FreeMarkdown`，这里不碰。
 */

import type { ComponentProps, ComponentType, CSSProperties, ReactNode } from 'react';
import { Children, isValidElement } from 'react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { readNodeText } from '../utils/node-text';

import styles from './index.scss';

/** 单元格：富内容档最多两行，超出尾部省略，截断才弹 tip；宽度随列现量，走 end 档 */
const ProseTd = ({ children }: ComponentProps<'td'>) => (
  <td>
    <FreeTruncatedText ellipsis="end" lines={2} position="top">
      {children}
    </FreeTruncatedText>
  </td>
);

const ProseTh = ({ children }: ComponentProps<'th'>) => (
  <th>
    <FreeTruncatedText ellipsis="end" position="top">
      {children}
    </FreeTruncatedText>
  </th>
);

/** 基础信息表里「记录 ID / 试卷 ID」行的标签原文：值格后面挂复制按钮，标签对不上的行原样放过 */
const RECORD_ID_LABEL = '记录 ID / 试卷 ID';

/**
 * 记录 ID 行：标签格原样渲染，值格把原文 children 与复制按钮排一行——复制动作归公共
 * `CopyIconButton`，这里只认这一行、不另写剪贴板逻辑；值为空时不挂按钮。
 */
const ProseTr = ({ children }: ComponentProps<'tr'>) => {
  const cells = Children.toArray(children);
  const [labelCell, valueCell] = cells;

  if (!isValidElement(labelCell) || !isValidElement(valueCell)) {
    return <tr>{children}</tr>;
  }

  const label = readNodeText((labelCell.props as { children?: ReactNode }).children).trim();

  if (label !== RECORD_ID_LABEL) {
    return <tr>{children}</tr>;
  }

  const valueProps = valueCell.props as { children?: ReactNode };
  const value = readNodeText(valueProps.children).trim();

  return (
    <tr>
      {labelCell}
      <td className={styles.recordIdValueCell}>
        {valueProps.children}
        {value ? (
          <CopyIconButton
            className={styles.recordIdCopyButton}
            iconSize={13}
            label="复制记录 ID"
            size="xs"
            text={value}
          />
        ) : null}
      </td>
      {cells.slice(2)}
    </tr>
  );
};

/** 每列保底占比：长短悬殊时短列不至于被挤成一条缝 */
const MIN_SHARE = 0.12;

/** 列宽下限：一格按 7px 估（CJK 两格 ≈ 一个字号宽），再加左右内边距；单列封顶不让长句拖成长卷 */
const UNIT_PX = 7;
const CELL_PADDING_PX = 20;
const MIN_COLUMN_PX = 88;
const MAX_COLUMN_PX = 320;

/** 取 0.9 分位、不看最大值：一格里偶尔的长串不该把整列撑宽 */
const PERCENTILE = 0.9;

/**
 * 文字按显示宽度折算成「半角格」：CJK 算两格、ASCII 算一格——列宽下限按它估，
 * 纯字数会把全中文的列估窄一半。
 */
const displayUnits = (node: ReactNode): number =>
  Array.from(readNodeText(node)).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0xff ? 2 : 1), 0);

/**
 * 每列各单元格的文字长度。跨列的空态 / 段头（colSpan > 1）不参与——
 * 它不代表某一列的内容量。
 */
const columnSamples = (children: ReactNode): number[][] => {
  const cells = Children.toArray(children).flatMap((group) => {
    if (!isValidElement(group)) {
      return [];
    }

    return Children.toArray(
      (group.props as { children?: ReactNode }).children,
    ).flatMap((row) => {
      if (!isValidElement(row)) {
        return [];
      }

      return Children.toArray(
        (row.props as { children?: ReactNode }).children,
      ).flatMap((cell, index) => {
        if (!isValidElement(cell)) {
          return [];
        }

        const { colSpan, children: cellChildren } = cell.props as {
          colSpan?: number;
          children?: ReactNode;
        };

        if (colSpan !== undefined && colSpan > 1) {
          return [];
        }

        return [{ index, length: displayUnits(cellChildren) }];
      });
    });
  });

  const maxIndex = cells.reduce((max, cell) => Math.max(max, cell.index), -1);

  if (maxIndex < 0) {
    return [];
  }

  return Array.from({ length: maxIndex + 1 }, (_, index) =>
    cells.filter((cell) => cell.index === index).map((cell) => cell.length));
};

/** 列宽权重：各列文字长度之和，只用来在容器里分份额 */
const columnWeights = (samples: number[][]): number[] =>
  samples.map((lengths) => lengths.reduce((sum, length) => sum + length, 0));

/**
 * 每列的舒适宽度（px）：按这一列 0.9 分位的文字长度估，短列给一个下限、长句列封顶。
 * 各列加起来的和就是表格的最小总宽——容器装不下时整表在这里横向滚，而不是把每列压成省略号。
 */
const columnMinWidths = (samples: number[][]): number[] =>
  samples.map((lengths) => {
    if (lengths.length === 0) {
      return MIN_COLUMN_PX;
    }

    const sorted = lengths.toSorted((a, b) => a - b);
    const p90 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * PERCENTILE) - 1)];
    const width = p90 * UNIT_PX + CELL_PADDING_PX;

    return Math.min(MAX_COLUMN_PX, Math.max(MIN_COLUMN_PX, Math.round(width)));
  });

/**
 * 列宽占比：先给每列保底 MIN_SHARE，剩余按 0.9 次幂的文字长度分配——次幂压一压长短悬殊，
 * 让最长的一列（例句 / 原因长句、表达式）拿到更多份额但不吃掉整行；纯均分（全 0 长度）时退回等宽。
 */
const columnWidths = (weights: number[]): number[] => {
  const sized = weights.map((w) => Math.pow(Math.max(w, 1), 0.9));
  const total = sized.reduce((sum, w) => sum + w, 0) || 1;
  const reserve = MIN_SHARE * sized.length;

  return sized.map((w) => MIN_SHARE + (1 - reserve) * (w / total));
};

/**
 * 作者手写的 raw HTML 表（基础信息键值格，自带 colgroup 与 inline style）：它自己定列宽与
 * 折行口径，不挂我们的权重 colgroup——两套 colgroup 并存浏览器只认第一份，反而压掉作者的定宽。
 */
const hasAuthorColgroup = (children: ReactNode): boolean =>
  Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === 'colgroup',
  );

/**
 * 表格横向滚动槽 + 列宽分配：fixed 布局下 colgroup 的 width 直接定列，超长表格在这里
 * 横向滚，不撑破正文栏；只有一列、或作者自带 colgroup 时不挂我们的 colgroup。
 */
const ProseTable = ({ children }: { children?: ReactNode }) => {
  const samples = columnSamples(children);
  const ownColgroup = samples.length > 1 && !hasAuthorColgroup(children);
  const colgroup = ownColgroup ? (
    <colgroup>
      {columnWidths(columnWeights(samples)).map((width) => (
        <col key={width.toFixed(6)} style={{ width: `${width * 100}%` }} />
      ))}
    </colgroup>
  ) : null;
  /*
   * 最小总宽：各列舒适宽度求和。容器比它宽时表格照旧铺满（百分比 colgroup 分份额），
   * 比它窄时整表收到这个宽度、在滚动槽里横向滚——窄窗下每列仍读得动，不被压成两行省略。
   * 走自定义属性而不是 `table` 的 inline style：`.prose table[style]` 是作者手写键值表的
   * 那条分支（auto 布局、按内容收窄），GFM 表带上 style 会被它一并接走。
   */
  const minWidth = ownColgroup
    ? columnMinWidths(samples).reduce((sum, width) => sum + width, 0)
    : undefined;

  return (
    <div
      className={styles.scroll}
      style={minWidth === undefined ? undefined
        : ({ '--prose-table-min': `${minWidth}px` } as CSSProperties)}
    >
      <table className={styles.sized}>
        {colgroup}
        {children}
      </table>
    </div>
  );
};

/** 传给 `FreeMarkdown` 的节点覆盖：模块级常量，身份稳定，memo 不被冲掉 */
export const proseTableComponents: {
  table: ComponentType<{ children?: ReactNode }>;
  tr: ComponentType<{ children?: ReactNode }>;
  td: ComponentType<{ children?: ReactNode }>;
  th: ComponentType<{ children?: ReactNode }>;
} = {
  table: ProseTable,
  tr: ProseTr,
  td: ProseTd,
  th: ProseTh,
};
