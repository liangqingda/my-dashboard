/**
 * 基础表格（前端 UI 基建）：Mantine `Table` 加项目统一外观。
 *
 * 底边框、表头排版与吸顶、行 hover、圆角外框与滚动只在这里定义一次；业务表格
 *（`NotesTable`、`RecordsTable`、`FilesTable`）只补列宽、行交互与单元格内容样式，
 * 不再各自写 `<table>`、包 `ScrollArea` 或加 `overflow`。
 * 分段组件（`Thead` / `Tbody` / `Tr` / `Th` / `Td`）也从这里取，避免业务侧再 import
 * 一份 Mantine 的 `Table`、进而出现两套外观。
 * `embedded` 是嵌在编辑器 / 详情里的档：不套圆角外框与内部滚动，表格跟着外层一起排；
 * 需要更紧的行高时再叠 `compact`。
 */

import { ScrollArea, Table } from '@mantine/core';

import { cx } from '@/utils/cx';

import type { FreeTableProps } from './types';

import styles from './index.scss';

/** 表格本体：`compact` 收紧内边距、`embedded` 去掉外框与滚动，其余外观由样式统一给 */
const FreeTableBase = ({
  className,
  compact = false,
  embedded = false,
  stickyHeader = true,
  tabularNums = false,
  viewportRef,
  ...rest
}: FreeTableProps) => {
  const table = (
    <Table
      className={cx(styles.table, compact && styles.compact, className)}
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
    <div className={styles.frame}>
      <ScrollArea
        className={styles.scroll}
        offsetScrollbars="y"
        scrollbarSize={6}
        scrollbars="y"
        /* 右侧留出与文件页同档的 16px：滚动条贴住列内容时，操作列图标会被压到边缘 */
        styles={{ viewport: { paddingInlineEnd: 16 } }}
        type="auto"
        viewportRef={viewportRef}
      >
        {table}
      </ScrollArea>
    </div>
  );
};

/** 挂上 Mantine 的分段组件，业务侧统一从 `FreeTable` 取用 */
const FreeTable = Object.assign(FreeTableBase, {
  Caption: Table.Caption,
  Tbody: Table.Tbody,
  Td: Table.Td,
  Th: Table.Th,
  Thead: Table.Thead,
  Tfoot: Table.Tfoot,
  Tr: Table.Tr,
});

export default FreeTable;
