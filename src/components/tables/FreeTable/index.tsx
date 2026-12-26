/**
 * 基础表格（前端 UI 基建）：Mantine `Table` 加项目统一外观。
 *
 * 底边框、表头排版与吸顶、行 hover、圆角外框与滚动只在这里定义一次；业务表格
 *（`NotesTable`、`RecordsTable`、`FilesTable`）只补列宽、行交互与单元格内容样式，
 * 不再各自写 `<table>`、包 `ScrollArea` 或加 `overflow`。
 * 分段组件（`Thead` / `Tbody` / `Tr` / `Th` / `Td`）也从这里取，避免业务侧再 import
 * 一份 Mantine 的 `Table`、进而出现两套外观。分组表按组拆 `GroupBody`，整组悬浮点亮段头，
 * 需要段头跟着滚（`stickyGroups`）时停在表头下沿，多级段头按业务给的层距逐层往下叠。
 * 操作列另有 `ActionTh` / `ActionTd` / `ActionGroup` 一组：表头居中、单元格居中、
 * 按钮组 6px 横排且不挂底片背景，全站表格操作列只走这一套口径；横滚到中间时两侧固定列
 * 外沿各带一道压边影，滚到边界就收。
 * `embedded` 是嵌在编辑器 / 详情里的档：不套圆角外框与内部滚动，表格跟着外层一起排；
 * 需要更紧的行高时再叠 `compact`。
 */

import { Group, ScrollArea, Skeleton, Table } from '@mantine/core';
import type { ComponentProps, ReactNode } from 'react';
import { useContext, useLayoutEffect, useRef } from 'react';

import LoadingMask from '@/components/feedback/LoadingMask';
import { TableEditableContext } from '@/tables/context';
import TableEditableProvider from '@/tables/provider';
import { cx } from '@/utils/cx';
import { EMPTY_CELL } from '@/utils/empty-cell';

import type { FreeTableProps, FreeTableSkeletonProps } from './types';

import styles from './index.scss';

/** 骨架行数：够铺满一屏即可，读完之后整块换成真实行 */
const SKELETON_ROWS = 6;

/** 表格本体：`compact` 收紧内边距、`embedded` 去掉外框与滚动，其余外观由样式统一给 */
const FreeTableBase = ({
  className,
  compact = false,
  editable = false,
  embedded = false,
  loading = false,
  stickyGroups = false,
  stickyHeader = true,
  tabularNums = false,
  viewportRef,
  ...rest
}: FreeTableProps) => {
  const frameRef = useRef<HTMLDivElement>(null);

  /**
   * 段头吸顶要停在表头下沿，多级段头再逐层往下叠：量出表头高度和一行段头的高度
   * 写到外框的 CSS 变量上，表头字号 / 浏览器缩放 / 行高变了跟着更新。
   * 不在样式里写死高度，留白调整时不用回来改；层数怎么换算成下移量由业务侧给。
   * 表头不吸顶（`stickyHeader={false}`）时它自己会滚走，锚点归零。
   */
  useLayoutEffect(() => {
    const frame = frameRef.current;

    if (!stickyGroups || embedded || frame === null) {
      return undefined;
    }

    const table = frame.querySelector('table');
    const thead = frame.querySelector('thead');

    /* 上一次写进外框的值：滚动里反复校正时只在真的变了才改样式，不白触发重算 */
    let lastHead = -1;
    let lastGroup = -1;

    const syncAnchor = () => {
      const headHeight =
        stickyHeader && thead !== null
          ? thead.getBoundingClientRect().height
          : 0;
      /**
       * 第一行组体首行就是段头：取它量一行段头的高度，多级叠加时按层级往上累加。
       * 每次重算都重新找一行——第一次进来时数据可能还没到，表格里一行段头都没有。
       */
      const groupRow = table?.querySelector('tbody > tr') ?? null;
      const groupHeight = groupRow?.getBoundingClientRect().height ?? 0;

      if (headHeight !== lastHead) {
        lastHead = headHeight;
        frame.style.setProperty('--free-table-head-height', `${headHeight}px`);
      }

      if (groupHeight !== lastGroup) {
        lastGroup = groupHeight;
        frame.style.setProperty(
          '--free-table-group-height',
          `${groupHeight}px`,
        );
      }
    };

    syncAnchor();

    if (table === null) {
      return () => {
        frame.style.removeProperty('--free-table-head-height');
        frame.style.removeProperty('--free-table-group-height');
      };
    }

    /* 观察整张表：行数变化（取数完成、折叠段）会改表格高度，段头行高跟着重算 */
    const observer = new ResizeObserver(syncAnchor);

    observer.observe(table);

    if (thead !== null) {
      observer.observe(thead);
    }

    /**
     * 表头高度偶尔会落后于实际（字体替换、页面缩放、窗口尺寸变化前后的时机差），
     * 差一点就在表头与吸顶段头之间露出一条缝。滚动时顺带校一次，代价只是一帧一次读表头。
     */
    let scrollParent = table.parentElement;

    while (scrollParent !== null) {
      const { overflowY } = getComputedStyle(scrollParent);

      if (overflowY === 'auto' || overflowY === 'scroll') {
        break;
      }

      scrollParent = scrollParent.parentElement;
    }

    let pending = 0;

    const onScroll = () => {
      if (pending !== 0) {
        return;
      }

      pending = requestAnimationFrame(() => {
        pending = 0;
        syncAnchor();
      });
    };

    scrollParent?.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();

      if (pending !== 0) {
        cancelAnimationFrame(pending);
      }

      scrollParent?.removeEventListener('scroll', onScroll);
      frame.style.removeProperty('--free-table-head-height');
      frame.style.removeProperty('--free-table-group-height');
    };
  }, [embedded, stickyGroups, stickyHeader]);

  /**
   * 固定列压边影：横向滚到中间时内容是从首列 / 操作列底下滑过去的，固定格外沿要压一道影
   * 说明这一列浮在上面。状态写到外框的 `data-ping-left` / `data-ping-right` 上，由样式在
   * 固定格伪元素里画——滚动里只改属性、不 setState，几十列的宽表不会因为滚动整片重渲染。
   * 滚到两端就收：到底了没有内容再从底下过来，影留在那里反而像一道多出来的边线。
   */
  useLayoutEffect(() => {
    const frame = frameRef.current;

    if (embedded || frame === null) {
      return undefined;
    }

    const viewport = frame.querySelector<HTMLElement>(
      '[data-scrollarea-viewport]',
    );

    if (viewport === null) {
      return undefined;
    }

    let pending = 0;

    /* 一屏装得下（没有可滚余量）时两侧都不出影，宽表刚取完数还没撑开的那一帧也不会闪 */
    const sync = () => {
      pending = 0;

      const maxScroll = viewport.scrollWidth - viewport.clientWidth;
      const pingLeft = viewport.scrollLeft > 1;
      const pingRight = maxScroll > 1 && viewport.scrollLeft < maxScroll - 1;

      frame.toggleAttribute('data-ping-left', pingLeft);
      frame.toggleAttribute('data-ping-right', pingRight);
    };

    const onScroll = () => {
      if (pending !== 0) {
        return;
      }

      pending = requestAnimationFrame(sync);
    };

    sync();
    viewport.addEventListener('scroll', onScroll, { passive: true });

    /*
     * 列数、容器宽度变了都会改「还能不能滚」：取数后列宽重新分配、窗口缩放、侧栏收起
     * 都要重算，否则一屏装得下的表会一直挂着滚动后才该出现的影。
     */
    const observer = new ResizeObserver(onScroll);
    const table = frame.querySelector('table');

    observer.observe(viewport);

    if (table !== null) {
      observer.observe(table);
    }

    return () => {
      viewport.removeEventListener('scroll', onScroll);
      observer.disconnect();

      if (pending !== 0) {
        cancelAnimationFrame(pending);
      }

      frame.removeAttribute('data-ping-left');
      frame.removeAttribute('data-ping-right');
    };
  }, [embedded]);

  const table = (
    <TableEditableProvider editable={editable}>
      <Table
        className={cx(
          styles.table,
          compact && styles.compact,
          embedded && styles.embedded,
          stickyGroups && styles.stickyGroups,
          className,
        )}
        highlightOnHover
        highlightOnHoverColor="var(--app-surface-hover)"
        stickyHeader={stickyHeader}
        tabularNums={tabularNums}
        withRowBorders={false}
        {...rest}
      />
    </TableEditableProvider>
  );

  if (embedded) {
    return table;
  }

  return (
    <div
      aria-busy={loading}
      className={cx(
        styles.frame,
        stickyGroups && stickyHeader && styles.stickyFrame,
      )}
      ref={frameRef}
    >
      <ScrollArea
        className={styles.scroll}
        scrollbarSize={6}
        /*
         * 固定列按业务预留的档位排版，不被内容挤压；剩余列随窗口分配宽度，文案在列内省略。
         * 竖向滚动照旧按行内容自动出现。
         */
        scrollbars="xy"
        /*
         * 右侧让出一档滚动条窄轨（菜单页里就是页面右内边距）：滚动条浮在这道轨上、
         * 贴着窗口右缘，表格线因此与标题栏右侧按钮落在同一条竖线上。
         * 不传 `offsetScrollbars`——它会把让位按 `scrollbarSize` 写死并压过这里的内边距。
         */
        styles={{ viewport: { paddingInlineEnd: 'var(--app-scroll-rail)' } }}
        type="auto"
        viewportRef={viewportRef}
      >
        {table}
      </ScrollArea>
      <LoadingMask visible={loading} />
    </div>
  );
};

/**
 * 判断单元格内容是不是「空」：`null` / `undefined` / 布尔、空串 / 纯空白串、或全是空节点的
 * 数组；元素节点（标签 / 组件）不算空——它内部有没有值归业务自己判。
 */
const isEmptyCell = (node: ReactNode): boolean => {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return true;
  }

  if (typeof node === 'string') {
    return node.trim() === '';
  }

  if (Array.isArray(node)) {
    return node.every(isEmptyCell);
  }

  return false;
};

/**
 * 数据单元格：内容最多两行，超出由 `.cell` 收掉；长文案仍由内层
 * `FreeTruncatedText` 尾部省略 + hover tip 出全量。编辑网格里不包这一层
 *（输入框要按自己的宽度占满单元格）；跨列铺满的行（空态、分组段头）也不包——
 * 段头那颗按钮要靠 `td > button` 认，包起来就够不着了。
 * 内容结构层判空时兜底全站统一占位符；组件节点内部的值为空仍由业务侧兜底。
 */
const Td = ({ children, colSpan, ...rest }: ComponentProps<typeof Table.Td>) => {
  const editable = useContext(TableEditableContext);
  const spanned = colSpan !== undefined && colSpan > 1;
  const empty = !editable && !spanned && isEmptyCell(children);

  return (
    <Table.Td colSpan={colSpan} {...rest}>
      {editable || spanned ? (
        children
      ) : (
        <div className={styles.cell}>
          {empty ? <span className={styles.emptyCell}>{EMPTY_CELL}</span> : children}
        </div>
      )}
    </Table.Td>
  );
};

/** 操作列表头：与普通表头同一外观，水平居中 */
const ActionTh = ({
  className,
  ...rest
}: ComponentProps<typeof Table.Th>) => (
  <Table.Th className={cx(styles.actionTh, className)} {...rest} />
);

/** 操作列单元格：水平居中；按钮组间距由 `ActionGroup` 统一给 */
const ActionTd = ({
  className,
  ...rest
}: ComponentProps<typeof Table.Td>) => (
  <Table.Td className={cx(styles.actionTd, className)} {...rest} />
);

/** 操作列按钮组：6px 横排居中、不换行，不带底片背景与描边 */
const ActionGroup = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <Group className={cx(styles.actionGroup, className)} gap={6} wrap="nowrap">
    {children}
  </Group>
);

/**
 * 首屏骨架行：第一趟取数还没回来时铺在表体里，每列两根等宽骨架条（第二根短一截），
 * 高度对齐真实的两行数据行，读到内容后整块换掉时不跳。列宽沿用表头声明
 * （`table-layout: fixed`），和真实行落在同一套列上。
 */
const SkeletonRows = ({
  columns,
  rows = SKELETON_ROWS,
}: FreeTableSkeletonProps) => (
  <Table.Tbody>
    {Array.from({ length: rows }, (_, row) => (
      <Table.Tr key={row}>
        {Array.from({ length: columns }, (_, column) => (
          <Table.Td key={column}>
            <div className={styles.skeletonCell}>
              <Skeleton height={14} />
              <Skeleton height={14} width="60%" />
            </div>
          </Table.Td>
        ))}
      </Table.Tr>
    ))}
  </Table.Tbody>
);

/**
 * 分组体的 tbody：一个分组段一个，段头行（`GroupHeader`）放在第一行。
 * 整组悬浮时段头标题与箭头跟着变主色——表格没有段容器，组体就是那个「段」，
 * 往上够到段头行全靠它；不按组拆 tbody 就做不出网格那种整段 hover（口径见 `README.md`）。
 */
const GroupBody = ({
  className,
  ...rest
}: ComponentProps<typeof Table.Tbody>) => (
  <Table.Tbody className={cx(styles.groupBody, className)} {...rest} />
);

/** 挂上 Mantine 的分段组件，业务侧统一从 `FreeTable` 取用 */
const FreeTable = Object.assign(FreeTableBase, {
  ActionGroup,
  ActionTd,
  ActionTh,
  Caption: Table.Caption,
  GroupBody,
  SkeletonRows,
  Tbody: Table.Tbody,
  Td,
  Th: Table.Th,
  Thead: Table.Thead,
  Tfoot: Table.Tfoot,
  Tr: Table.Tr,
});

export default FreeTable;
