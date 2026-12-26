/**
 * 预览弹窗里 GFM 表格的排版增量：fixed 布局、单元格最多两行、超出尾部省略，
 * 被截断时 hover / 键盘聚焦弹全量（行内代码 / 链接原样进 tip）。
 *
 * `FreeMarkdown` 只渲染节点、不管排版，这里通过它的 `components` 覆盖 `table` / `tr` / `td` / `th`：
 * `table` 包一层横向滚动槽并按各列文字长度比例分配列宽（colgroup），`tr` 只给基础信息表里的
 * 记录 ID 行的值格挂复制按钮，`td` / `th` 把单元格节点交给 `FreeTruncatedText` 的富内容档
 * （数据格两行 end 省略、表头单行，截断判断与 tip 都归它）。渲染栈（插件表）仍锁在 `FreeMarkdown`，这里不碰。
 */

import type { ComponentProps, ComponentType, ReactNode } from 'react';
import { Children, isValidElement } from 'react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { EMPTY_CELL } from '@/utils/empty-cell';

import { readNodeText } from '../utils/node-text';

import styles from './index.scss';

/** 单元格纯文本为空（空段落 / 全空行内节点）时判为缺失，兜底统一占位符 */
const isEmptyCell = (node: ReactNode): boolean => readNodeText(node).trim() === '';

/** 单元格：富内容档最多两行，超出尾部省略，截断才弹 tip；宽度随列现量，走 end 档 */
const ProseTd = ({ children }: ComponentProps<'td'>) => {
  const empty = isEmptyCell(children);

  return (
    <td>
      <FreeTruncatedText
        className={empty ? styles.empty : undefined}
        ellipsis="end"
        lines={2}
        position="top"
      >
        {empty ? EMPTY_CELL : children}
      </FreeTruncatedText>
    </td>
  );
};

const ProseTh = ({ children }: ComponentProps<'th'>) => {
  const empty = isEmptyCell(children);

  return (
    <th>
      <FreeTruncatedText
        className={empty ? styles.empty : undefined}
        ellipsis="end"
        position="top"
      >
        {empty ? EMPTY_CELL : children}
      </FreeTruncatedText>
    </th>
  );
};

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
        {value ? (
          valueProps.children
        ) : (
          <span className={styles.empty}>{EMPTY_CELL}</span>
        )}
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

/** 递归统计节点里的文字长度：纯文本拼好再取长度，只当列宽权重 */
const textLength = (node: ReactNode): number => readNodeText(node).length;

/**
 * 列宽权重：把 thead / tbody 每一行的单元格文字长度按列累加。跨列的空态 / 段头
 *（colSpan > 1）不参与——它不代表某一列的内容量。
 */
const columnWeights = (children: ReactNode): number[] => {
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

        return [{ index, length: textLength(cellChildren) }];
      });
    });
  });

  const maxIndex = cells.reduce((max, cell) => Math.max(max, cell.index), -1);

  if (maxIndex < 0) {
    return [];
  }

  const weights = Array.from({ length: maxIndex + 1 }, () => 0);

  for (const cell of cells) {
    weights[cell.index] += cell.length;
  }

  return weights;
};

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
  const weights = columnWeights(children);
  const colgroup =
    weights.length > 1 && !hasAuthorColgroup(children) ? (
      <colgroup>
        {columnWidths(weights).map((width) => (
          <col key={width.toFixed(6)} style={{ width: `${width * 100}%` }} />
        ))}
      </colgroup>
    ) : null;

  return (
    <div className={styles.scroll}>
      <table>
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
