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
 * 按钮组 6px 横排且不挂底片背景，全站表格操作列只走这一套口径。
 * `embedded` 是嵌在编辑器 / 详情里的档：不套圆角外框与内部滚动，表格跟着外层一起排；
 * 需要更紧的行高时再叠 `compact`。
 */

import { Group, ScrollArea, Table } from '@mantine/core';
import type { ComponentProps, ReactNode } from 'react';
import { useLayoutEffect, useRef } from 'react';

import { cx } from '@/utils/cx';

import type { FreeTableProps } from './types';

import styles from './index.scss';

/** 表格本体：`compact` 收紧内边距、`embedded` 去掉外框与滚动，其余外观由样式统一给 */
const FreeTableBase = ({
  className,
  compact = false,
  embedded = false,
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

      frame.style.setProperty('--free-table-head-height', `${headHeight}px`);
      frame.style.setProperty('--free-table-group-height', `${groupHeight}px`);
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

    return () => {
      observer.disconnect();
      frame.style.removeProperty('--free-table-head-height');
      frame.style.removeProperty('--free-table-group-height');
    };
  }, [embedded, stickyGroups, stickyHeader]);

  const table = (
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
  );

  if (embedded) {
    return table;
  }

  return (
    <div className={styles.frame} ref={frameRef}>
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
    </div>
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
  Tbody: Table.Tbody,
  Td: Table.Td,
  Th: Table.Th,
  Thead: Table.Thead,
  Tfoot: Table.Tfoot,
  Tr: Table.Tr,
});

export default FreeTable;
