import { memo } from 'react';
import { Badge } from '@mantine/core';

import NoteRowActions from '@/components/buttons/NoteRowActions';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import GroupHeader from '@/components/panels/GroupHeader';
import CollectionFolderRow from '@/components/tables/CollectionFolderRow';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';
import type { TechRecord } from '@/utils/tech-notes';

import { EMPTY_CELL } from '../constants';
import { categoryLabel, updatedAtLabel } from '../utils/notes';

import type { NotesTableProps } from './types';

import styles from './index.scss';

/**
 * 表格平铺：一行一篇笔记。分类、学习顺序、更新时间都是单元格里的纯文字；结论单独成列，
 * 单行尾部省略；表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，
 * 这里只管列宽与内容。「学习顺序」与「更新时间」两列标题可点击切换排序
 * （默认学习顺序升序，切换规则见 `useTableSort`）。
 * 操作列与英语笔记表格同一份（`NoteRowActions`）：程序坞那颗按这一篇在不在坞里换去向，
 * 复制那颗给相对路径；列宽按两颗 sm 按钮预留。
 *
 * 表格与网格看同一层：当前文件夹里的分类组 / 分类排成文件夹行（公共 `CollectionFolderRow`），
 * 点开进下一层，回上一层走页面顶部那条路径条。文件夹行排在笔记行之前，占满整行。
 *
 * 分组显示时多一层段头行：按条目类型（笔记 / 已掌握）切段，段按组内最新更新时间倒序，
 * 段内沿用表头的排序——切段只决定「哪一段先出现」，不另排一套顺序。
 * 一段一个组体（`FreeTable.GroupBody`），段头行放组体第一行，悬浮段内任意行时段头跟着变主色；
 * 段头走公共 `GroupHeader`（与文件页 / 英语笔记同一颗），整行可点折叠；
 * 类型已由段头承担，分组时「分类」列整列收起。
 */
const NotesTable = memo(
  ({
    rows,
    folders,
    countUnit,
    onOpenFolder,
    groups,
    collapsedGroups,
    sort,
    onSort,
    categoryLabels,
    dockedNoteKeys,
    onOpen,
    onToggleDock,
    onToggleGroup,
    loading,
    filtered,
    viewportRef,
  }: NotesTableProps) => {
    /** 首次读取还没有行，先不报 0，避免「笔记 (0)」这种误导 */
    const showCount = !(loading && rows.length === 0);

    /** 分组时收起「分类」列：段头已经写着条目类型，分类已由文件夹承担，单元格再重复一遍只是白占宽度 */
    const hideCategory = groups !== null;
    /** 空态行的合并列数：跟着当前列数走，别让空态把表头撑出缺口 */
    const columnCount = hideCategory ? 5 : 6;
    /** 这一层什么都没有：既没有文件夹也没有笔记，才报空 */
    const isEmpty = rows.length === 0 && folders.length === 0;

    /** 文件夹行：分类组 / 分类排在这一层笔记之前，点开进下一层 */
    const folderRows = folders.map((folder) => (
      <CollectionFolderRow
        columnCount={columnCount}
        countUnit={countUnit}
        folder={folder}
        key={folder.key}
        onOpen={onOpenFolder}
      />
    ));

    /** 一行的渲染：平铺与分组共用，免得同一份单元格写两遍 */
    const renderRow = (record: TechRecord) => (
      <FreeTable.Tr
        className={styles.row}
        data-content-anchor={record.id}
        key={record.id}
        onClick={() => onOpen(record)}
      >
        <FreeTable.Td className={styles.nameWidth}>
          <FreeTruncatedText
            className={styles.name}
            ellipsis="end"
            lines={2}
            onClick={() => onOpen(record)}
            text={record.title}
          />
        </FreeTable.Td>
        <FreeTable.Td>
          <FreeTruncatedText
            className={styles.summary}
            ellipsis="end"
            lines={2}
            text={record.summary || EMPTY_CELL}
          />
        </FreeTable.Td>
        {hideCategory ? null : (
          <FreeTable.Td className={styles.categoryWidth}>
            <div className={styles.categoryCell}>
              <FreeTruncatedText
                className={styles.category}
                ellipsis="end"
                lines={2}
                text={categoryLabel(categoryLabels, record.category)}
              />
              {record.mastered ? (
                <Badge
                  className={styles.masteredBadge}
                  color="teal"
                  size="xs"
                  variant="light"
                >
                  已掌握
                </Badge>
              ) : null}
            </div>
          </FreeTable.Td>
        )}
        <FreeTable.Td className={styles.orderWidth}>
          <FreeTruncatedText
            className={styles.order}
            ellipsis="end"
            lines={2}
            text={record.routeOrder || EMPTY_CELL}
          />
        </FreeTable.Td>
        <FreeTable.Td className={cx(styles.timeWidth, styles.time)}>
          {updatedAtLabel(record.updatedAt) || EMPTY_CELL}
        </FreeTable.Td>
        <FreeTable.ActionTd className={styles.actionWidth}>
          <FreeTable.ActionGroup>
            <NoteRowActions
              bare
              docked={dockedNoteKeys.has(record.title)}
              onToggleDock={(sourceEl) => onToggleDock(record, sourceEl)}
              relativePath={record.note}
            />
          </FreeTable.ActionGroup>
        </FreeTable.ActionTd>
      </FreeTable.Tr>
    );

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
                      : '在 learn-tech 里跑一次 note.py add 就会出现在这里'
                  }
                  icon={filtered ? 'searchOff' : 'inbox'}
                  message={
                    filtered
                      ? '没有符合当前筛选条件的笔记'
                      : '还没有技术笔记'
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
            {rows.map(renderRow)}
          </FreeTable.Tbody>
        );
      }

      return (
        <>
          {folderRows.length === 0 ? null : (
            <FreeTable.Tbody>{folderRows}</FreeTable.Tbody>
          )}
          {groups.map((group) => {
        const collapsed = collapsedGroups.has(group.key);

        return (
          /* 一段一个组体：段头行放第一行，悬浮段内任意行段头都变主色 */
          <FreeTable.GroupBody key={group.key}>
            {/* 段头行整行可点折叠：外观、箭头与条数由 GroupHeader 给，行容器与 hover 由表格给 */}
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
          })}
        </>
      );
    };

    return (
      <FreeTable
        loading={loading && (rows.length > 0 || folders.length > 0)}
        stickyGroups={groups !== null}
        tabularNums
        viewportRef={viewportRef}
      >
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th className={styles.nameWidth} scope="col">
              笔记
              {showCount ? (
                <span className={styles.count}>({rows.length})</span>
              ) : null}
            </FreeTable.Th>
            <FreeTable.Th scope="col">
              描述
            </FreeTable.Th>
            {hideCategory ? null : (
              <FreeTable.Th className={styles.categoryWidth} scope="col">
                分类
              </FreeTable.Th>
            )}
            <SortableTh
              className={styles.orderWidth}
              label="学习顺序"
              onSort={onSort}
              sort={sort}
              sortKey="order"
            />
            <SortableTh
              className={styles.timeWidth}
              label="更新时间"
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

export default NotesTable;
