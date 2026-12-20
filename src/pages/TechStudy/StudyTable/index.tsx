import { memo } from 'react';
import { Badge } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import GroupHeader from '@/components/panels/GroupHeader';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';
import type { StudyRecord } from '@/utils/study-notes';

import { EMPTY_CELL } from '../constants';
import type { StudyGroup, StudyTableProps } from '../types';
import { DIRECTORY_TAG_LABEL, isDirectoryNote, updatedAtLabel } from '../utils/study';

import styles from './index.scss';

/** 段头缩进的层级上限：再深的目录按这一档算，别把段名一路挤到右边 */
const MAX_GROUP_DEPTH = 4;

/**
 * 学习笔记表格：一行一篇，标题、分类、更新时间都是纯文字，点行打开预览。
 * 标题与更新时间两列可排序（默认更新时间新的在前，切换规则见 `useTableSort`）；
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只补列宽与内容。
 *
 * 分组显示时多一层段头行：按分类切段时「分类」列整列收起（段头已写着分类），
 * 按目录层级细分时子段按 `depth` 逐层内缩，收起祖先段时整棵子树都不铺。
 * 段头一律走公共 `GroupHeader`（与方案页 / 文件页同一颗），整行可点折叠；
 * 一段一个组体（`FreeTable.GroupBody`），悬浮段内任意行时段头跟着变主色。
 */
const StudyTable = memo(
  ({
    collapsedGroups,
    filtered,
    groups,
    hideCategory,
    loading,
    onOpen,
    onSort,
    onToggleGroup,
    records,
    sort,
    viewportRef,
  }: StudyTableProps) => {
    /** 空态行的合并列数：跟着当前列数走，别让空态把表头撑出缺口 */
    const columnCount = hideCategory ? 2 : 3;

    const renderRow = (record: StudyRecord, depth = 0) => (
      <FreeTable.Tr
        data-content-anchor={record.path}
        key={record.path}
        onClick={() => onOpen(record)}
      >
        {/* 行跟着所属段内缩：和段名对齐，一眼看出这一篇挂在哪一段下；平铺时 depth 为 0 不缩 */}
        <FreeTable.Td
          className={cx(styles.nameWidth, styles.nameCell)}
          data-depth={Math.min(depth, MAX_GROUP_DEPTH)}
        >
          <span className={styles.nameCellInner}>
            <FreeTruncatedText
              className={styles.name}
              ellipsis="end"
              onClick={() => onOpen(record)}
              text={record.title}
            />
            {isDirectoryNote(record) ? (
              <Badge
                className={styles.badge}
                color="blue"
                size="xs"
                variant="light"
              >
                {DIRECTORY_TAG_LABEL}
              </Badge>
            ) : null}
          </span>
        </FreeTable.Td>
        {hideCategory ? null : (
          <FreeTable.Td className={styles.categoryWidth}>
            <FreeTruncatedText
              className={styles.category}
              ellipsis="end"
              text={record.categoryLabel || record.category || EMPTY_CELL}
            />
          </FreeTable.Td>
        )}
        <FreeTable.Td className={styles.timeWidth}>
          {updatedAtLabel(record.updatedAt) || EMPTY_CELL}
        </FreeTable.Td>
      </FreeTable.Tr>
    );

    /** 一段：段头行 + 段内直属的行；收起时只留段头，子段由页面先滤掉 */
    const renderGroup = (group: StudyGroup) => {
      const collapsed = collapsedGroups.has(group.key);

      return (
        /* 一段一个组体：段头行放第一行，悬浮段内任意行段头都变主色 */
        <FreeTable.GroupBody key={group.key}>
          {/* 段头行整行可点折叠：外观、箭头与条数由 GroupHeader 给，行容器与 hover 由表格给。
              段头必须直连 Td：FreeTable 的「悬浮段内任意行、段头变主色」认的是 `td > button`，
              套一层 div 就只认不到了，一级二级段头都会不发亮 */}
          <FreeTable.Tr
            className={styles.groupRow}
            onClick={() => onToggleGroup(group.key)}
          >
            <FreeTable.Td
              className={styles.groupCell}
              colSpan={columnCount}
              data-depth={Math.min(group.depth, MAX_GROUP_DEPTH)}
            >
              <GroupHeader
                collapsed={collapsed}
                count={group.count}
                label={group.label}
                onToggle={() => onToggleGroup(group.key)}
              />
            </FreeTable.Td>
          </FreeTable.Tr>
          {collapsed
            ? null
            : group.rows.map((record) => renderRow(record, group.depth))}
        </FreeTable.GroupBody>
      );
    };

    /** 表格主体：没行时按加载档给骨架 / 空态；分组时一段一个组体，否则平铺 */
    const renderBody = () => {
      if (records.length === 0) {
        if (loading) {
          return <FreeTable.SkeletonRows columns={columnCount} />;
        }

        return (
          <FreeTable.Tbody>
            <FreeTable.Tr>
              <FreeTable.Td colSpan={columnCount}>
                <FreeEmpty
                  description={
                    filtered
                      ? undefined
                      : '用 study-notes 写一篇（如 database:表）就会出现在这里'
                  }
                  icon={filtered ? 'searchOff' : 'inbox'}
                  message={
                    filtered ? '没有符合当前筛选条件的笔记' : '还没有学习笔记'
                  }
                />
              </FreeTable.Td>
            </FreeTable.Tr>
          </FreeTable.Tbody>
        );
      }

      if (groups === null) {
        return (
          <FreeTable.Tbody>
            {records.map((record) => renderRow(record))}
          </FreeTable.Tbody>
        );
      }

      return groups.map(renderGroup);
    };

    return (
      <FreeTable
        loading={loading && records.length > 0}
        stickyGroups={groups !== null}
        tabularNums
        viewportRef={viewportRef}
      >
        <FreeTable.Thead>
          <FreeTable.Tr>
            <SortableTh
              className={styles.nameWidth}
              label="标题"
              onSort={onSort}
              sort={sort}
              sortKey="title"
            />
            {hideCategory ? null : (
              <FreeTable.Th className={styles.categoryWidth} scope="col">
                分类
              </FreeTable.Th>
            )}
            <SortableTh
              className={styles.timeWidth}
              label="更新时间"
              onSort={onSort}
              sort={sort}
              sortKey="updated"
            />
          </FreeTable.Tr>
        </FreeTable.Thead>
        {renderBody()}
      </FreeTable>
    );
  },
);

export default StudyTable;
