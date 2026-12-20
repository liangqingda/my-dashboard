import { memo } from 'react';
import { Badge } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import GroupHeader from '@/components/panels/GroupHeader';
import CollectionFolderRow from '@/components/tables/CollectionFolderRow';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { formatDateTime } from '@/utils/format';
import type { TaggedRowGroup } from '@/utils/grouped-rows';

import { EMPTY_CELL, STATUS_COLORS, STATUS_LABELS } from '../constants';
import type { RecordSummary } from '../types';
import { checklistCategoryLabel, formatTenStreak } from '../utils/records';

import type { RecordsTableProps } from './types';

import styles from './index.scss';

/** 下次复习时间：没排期（已掌握 / 未排）显示占位，不留空单元格 */
const formatNextReview = (value: string | null): string =>
  value === null || value === '' ? EMPTY_CELL : formatDateTime(value);

/** 平铺时 7 列；分组时「分类」列整列收起（段头已写着分类），少一列 */
const FLAT_COLUMN_COUNT = 7;
const GROUPED_COLUMN_COUNT = 6;

/**
 * 记录表格：一行一条记录。整行是打开入口（键盘走标题那个按钮），
 * 操作列两个图标：复制记录 ID（复制给 learn-english 命令用）与删除，
 * 两个按钮自己吞掉点击，不会顺带打开详情。
 * 表头计数在命中数超过展示上限时写成「展示 / 命中」。
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只管列宽与内容。
 * 「下次复习」「最近更新」两列标题可点切换排序（切换规则见 `useTableSort`）。
 *
 * 表格与网格看同一层：当前文件夹里的分类排成文件夹行（公共 `CollectionFolderRow`），
 * 点开进下一层，回上一层走页面顶部那条路径条。
 *
 * 分组显示时按学习状态切段：段头走公共 `GroupHeader`、整行可点折叠，
 * 一段一个组体（`FreeTable.GroupBody`），段头在吸顶表头下逐段顶住。
 */
const RecordsTable = memo(
  ({
    collapsedGroups,
    countUnit,
    folders,
    groups,
    loading,
    onOpenFolder,
    records,
    totalCount,
    categoryLabels,
    sort,
    onSort,
    onOpen,
    onDelete,
    onToggleGroup,
    viewportRef,
  }: RecordsTableProps) => {
    const grouped = groups !== null;
    const columnCount = grouped ? GROUPED_COLUMN_COUNT : FLAT_COLUMN_COUNT;
    /** 首屏还没有行：表体铺骨架行，表头照常留着 */
    const showSkeleton = loading && records.length === 0;
    /** 首次读取还没结果，先不报 0，避免「知识点 (0)」这种误导 */
    const showCount = !(loading && totalCount === 0);

    /** 文件夹行：分类排在这一层记录之前，点开进下一层 */
    const folderRows = folders.map((folder) => (
      <CollectionFolderRow
        columnCount={columnCount}
        countUnit={countUnit}
        folder={folder}
        key={folder.key}
        onOpen={onOpenFolder}
      />
    ));

    const renderRow = (record: RecordSummary) => (
      <FreeTable.Tr
        className={styles.row}
        data-content-anchor={record.id}
        key={record.id}
        onClick={() => onOpen(record)}
      >
        <FreeTable.Td className={styles.titleWidth}>
          <FreeTruncatedText
            className={styles.title}
            ellipsis="end"
            lines={2}
            onClick={() => onOpen(record)}
            text={record.title}
          />
        </FreeTable.Td>
        {grouped ? null : (
          <FreeTable.Td>
            <FreeTruncatedText
              className={styles.category}
              ellipsis="end"
              lines={2}
              text={checklistCategoryLabel(categoryLabels, record.categoryKey)}
            />
          </FreeTable.Td>
        )}
        <FreeTable.Td>
          <Badge color={STATUS_COLORS[record.status]} size="xs" variant="light">
            {STATUS_LABELS[record.status]}
          </Badge>
        </FreeTable.Td>
        <FreeTable.Td className={styles.streak}>
          {formatTenStreak(record.masteredTenStreak)}
        </FreeTable.Td>
        <FreeTable.Td className={styles.time}>
          {formatNextReview(record.nextReviewAt)}
        </FreeTable.Td>
        <FreeTable.Td className={styles.time}>
          {record.updatedAt ? formatDateTime(record.updatedAt) : EMPTY_CELL}
        </FreeTable.Td>
        <FreeTable.ActionTd className={styles.actionWidth}>
          <FreeTable.ActionGroup>
            <CopyIconButton label="复制记录 ID" text={record.id} />
            <FreeIconAction
              label={`删除「${record.title}」`}
              onClick={(event) => {
                // 整行是打开入口：点删除只删，不打开详情
                event.stopPropagation();
                onDelete(record);
              }}
              tone="danger"
              tooltipLabel="删除这条记录"
            >
              <IconTrash size={15} stroke={1.9} />
            </FreeIconAction>
          </FreeTable.ActionGroup>
        </FreeTable.ActionTd>
      </FreeTable.Tr>
    );

    /** 一段：段头行 + 段内记录；收起时只留段头 */
    const renderGroup = (group: TaggedRowGroup<RecordSummary>) => {
      const collapsed = collapsedGroups.has(group.key);

      return (
        <FreeTable.GroupBody key={group.key}>
          <FreeTable.Tr
            className={styles.groupRow}
            onClick={() => onToggleGroup(group.key)}
          >
            <FreeTable.Td colSpan={columnCount}>
              <GroupHeader
                collapsed={collapsed}
                count={group.rows.length}
                label={group.label}
                onToggle={() => onToggleGroup(group.key)}
              />
            </FreeTable.Td>
          </FreeTable.Tr>
          {collapsed ? null : group.rows.map(renderRow)}
        </FreeTable.GroupBody>
      );
    };

    /** 表体三支：首屏骨架行 / 平铺行 / 分组段；空态在页面那边，不进表体 */
    const renderBody = () => {
      if (showSkeleton) {
        return <FreeTable.SkeletonRows columns={columnCount} />;
      }

      if (groups === null) {
        return (
          <FreeTable.Tbody>
            {folderRows}
            {records.map(renderRow)}
          </FreeTable.Tbody>
        );
      }

      return (
        <>
          {folderRows.length === 0 ? null : (
            <FreeTable.Tbody>{folderRows}</FreeTable.Tbody>
          )}
          {groups.map(renderGroup)}
        </>
      );
    };

    return (
      <FreeTable
        loading={loading && (records.length > 0 || folders.length > 0)}
        stickyGroups={grouped}
        tabularNums
        viewportRef={viewportRef}
      >
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th className={styles.titleWidth} scope="col">
              知识点
              {showCount ? (
                <span className={styles.headerCount}>
                  {records.length === totalCount
                    ? `(${totalCount})`
                    : `(${records.length} / ${totalCount})`}
                </span>
              ) : null}
            </FreeTable.Th>
            {grouped ? null : (
              <FreeTable.Th className={styles.categoryWidth} scope="col">
                分类
              </FreeTable.Th>
            )}
            <FreeTable.Th className={styles.statusWidth} scope="col">
              状态
            </FreeTable.Th>
            <FreeTable.Th className={styles.streakWidth} scope="col">
              连续满分
            </FreeTable.Th>
            <SortableTh
              className={styles.timeWidth}
              label="下次复习"
              onSort={onSort}
              sort={sort}
              sortKey="nextReview"
            />
            <SortableTh
              className={styles.timeWidth}
              label="最近更新"
              onSort={onSort}
              sort={sort}
              sortKey="updated"
            />
            <FreeTable.ActionTh className={styles.actionWidth} scope="col">
              操作
            </FreeTable.ActionTh>
          </FreeTable.Tr>
        </FreeTable.Thead>
        {renderBody()}
      </FreeTable>
    );
  },
);

export default RecordsTable;
