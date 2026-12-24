import { memo } from 'react';
import { Badge } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import GroupHeader from '@/components/panels/GroupHeader';
import CollectionFolderRow from '@/components/tables/CollectionFolderRow';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';
import type { StudyRecord } from '@/utils/study-notes';

import { EMPTY_CELL, FOLDER_GROUP_KEY, FOLDER_GROUP_LABEL } from '../constants';
import type { StudyGroup, StudyTableProps } from '../types';
import { DIRECTORY_TAG_LABEL, isDirectoryNote, updatedAtLabel } from '../utils/study';

import styles from './index.scss';

/**
 * 学习笔记表格：一行一篇，标题、分类、更新时间都是纯文字，点行打开预览。
 * 标题与更新时间两列可排序（默认更新时间新的在前，切换规则见 `useTableSort`）；
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只补列宽与内容。
 *
 * 表格与网格看同一层：当前文件夹里的领域 / 目录排成文件夹行（公共 `CollectionFolderRow`），
 * 点开进下一层，回上一层走页面顶部那条路径条；领域 / 目录既已由文件夹承担，分组时「分类」列整列收起。
 *
 * 分组显示时多一层段头行：按条目类型（目录 / 文件夹 / 笔记）切段，段头一律走公共 `GroupHeader`
 * （与方案页 / 文件页同一颗），整行可点折叠；一段一个组体（`FreeTable.GroupBody`），
 * 悬浮段内任意行时段头跟着变主色。段序与网格同一口径：固定段（`pinnedGroupKeys`，即「目录」）
 * 恒在最上，文件夹段紧随其后，其余条目段在下面。
 */
const StudyTable = memo(
  ({
    collapsedGroups,
    countUnit,
    filtered,
    folders,
    groups,
    hideCategory,
    loading,
    onOpenFolder,
    onOpen,
    onSort,
    onToggleGroup,
    pinnedGroupKeys = [],
    records,
    sort,
    viewportRef,
  }: StudyTableProps) => {
    /** 空态行的合并列数：跟着当前列数走，别让空态把表头撑出缺口 */
    const columnCount = hideCategory ? 2 : 3;
    /** 这一层什么都没有：既没有文件夹也没有笔记，才报空 */
    const isEmpty = records.length === 0 && folders.length === 0;

    /** 文件夹行：领域 / 目录排在这一层笔记之前，点开进下一层 */
    const folderRows = folders.map((folder) => (
      <CollectionFolderRow
        columnCount={columnCount}
        countUnit={countUnit}
        folder={folder}
        key={folder.key}
        onOpen={onOpenFolder}
      />
    ));

    const renderRow = (record: StudyRecord) => (
      <FreeTable.Tr
        data-content-anchor={record.path}
        key={record.path}
        onClick={() => onOpen(record)}
      >
        <FreeTable.Td className={cx(styles.nameWidth, styles.nameCell)}>
          <span className={styles.nameCellInner}>
            <FreeTruncatedText
              className={styles.name}
              ellipsis="end"
              lines={2}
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
              lines={2}
              text={record.categoryLabel || record.category || EMPTY_CELL}
            />
          </FreeTable.Td>
        )}
        <FreeTable.Td className={styles.timeWidth}>
          {updatedAtLabel(record.updatedAt) || EMPTY_CELL}
        </FreeTable.Td>
      </FreeTable.Tr>
    );

    /** 一段：段头行 + 段内的行；收起时只留段头 */
    const renderGroup = (group: StudyGroup) => {
      const collapsed = collapsedGroups.has(group.key);

      return (
        /* 一段一个组体：段头行放第一行，悬浮段内任意行段头都变主色 */
        <FreeTable.GroupBody key={group.key}>
          {/* 段头行整行可点折叠：外观、箭头与条数由 GroupHeader 给，行容器与 hover 由表格给。
              段头必须直连 Td：FreeTable 的「悬浮段内任意行、段头变主色」认的是 `td > button`，
              套一层 div 就只认不到了，段头不会发亮 */}
          <FreeTable.Tr
            className={styles.groupRow}
            onClick={() => onToggleGroup(group.key)}
          >
            <FreeTable.Td className={styles.groupCell} colSpan={columnCount}>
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

    /** 文件夹段：与网格里的「文件夹」段同一档，段头也能折叠（收起后只剩一行标题） */
    const renderFolderGroup = () => {
      const collapsed = collapsedGroups.has(FOLDER_GROUP_KEY);

      return (
        <FreeTable.GroupBody key={FOLDER_GROUP_KEY}>
          <FreeTable.Tr
            className={styles.groupRow}
            onClick={() => onToggleGroup(FOLDER_GROUP_KEY)}
          >
            <FreeTable.Td className={styles.groupCell} colSpan={columnCount}>
              <GroupHeader
                collapsed={collapsed}
                count={folders.length}
                label={FOLDER_GROUP_LABEL}
                onToggle={() => onToggleGroup(FOLDER_GROUP_KEY)}
              />
            </FreeTable.Td>
          </FreeTable.Tr>
          {collapsed ? null : folderRows}
        </FreeTable.GroupBody>
      );
    };

    /** 表格主体：这一层空着时按加载档给骨架 / 空态；分组时一段一个组体，否则平铺 */
    const renderBody = () => {
      if (isEmpty) {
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
            {folderRows}
            {records.map(renderRow)}
          </FreeTable.Tbody>
        );
      }

      /** 固定段（目录）在上、文件夹段紧跟、其余条目段在下——与网格的分组段序同一口径 */
      const pinnedGroups = groups.filter((group) =>
        pinnedGroupKeys.includes(group.key),
      );
      const restGroups = groups.filter(
        (group) => !pinnedGroupKeys.includes(group.key),
      );

      return (
        <>
          {pinnedGroups.map(renderGroup)}
          {folderRows.length === 0 ? null : renderFolderGroup()}
          {restGroups.map(renderGroup)}
        </>
      );
    };

    return (
      <FreeTable
        loading={loading && (records.length > 0 || folders.length > 0)}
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
