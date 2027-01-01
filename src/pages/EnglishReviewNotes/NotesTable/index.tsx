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

import { EMPTY_CELL } from '../constants';
import type { NoteRow } from '../types';
import { getNoteRelativePath } from '../utils/notes';

import type { NotesTableProps } from './types';

import styles from './index.scss';

/**
 * 表格平铺：一行一篇笔记，分类（列标题来自记录仓库的分类清单）只是
 * 「分类」单元格的内容，不再当列标题。分类、下次复习与更新时间三列标题可点击切换排序。
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只管列宽与内容。
 *
 * 分组显示时多一层段头行：段序跟随表头当前排序（默认按组内最新更新时间倒序），
 * 已归档固定最后一段，段内沿用表头的排序——切段只决定「哪一段先出现」，不另排一套顺序。
 * 一段一个组体（`FreeTable.GroupBody`），段头行放组体第一行，悬浮段内任意行时段头跟着变主色；
 * 段头走公共 `GroupHeader`（与文件页 / 服务页同一颗），整行可点折叠；分类已由段头承担，
 * 分组时「分类」列与「已归档」徽标一起收起，不再逐行重复。
 */
const NotesTable = memo(({
  countUnit,
  folders,
  onOpenFolder,
  rows,
  groups,
  collapsedGroups,
  loading,
  filtered,
  shelvedNoteKeys,
  onOpen,
  onSort,
  onToggleShelf,
  onToggleGroup,
  sort,
}: NotesTableProps) => {
  /** 首次读取还没有行，先不报 0，避免「笔记 (0)」这种误导 */
  const showCount = !(loading && rows.length === 0);

  /** 分组时收起「分类」列：段头已经写着条目类型，分类由文件夹承担，单元格再重复一遍只是白占宽度 */
  const hideCategory = groups !== null;
  /** 空态行的合并列数：跟着当前列数走，别让空态把表头撑出缺口 */
  const columnCount = hideCategory ? 5 : 6;
  /** 这一层什么都没有：既没有文件夹也没有笔记，才报空 */
  const isEmpty = rows.length === 0 && folders.length === 0;

  /** 文件夹行：分类排在这一层笔记之前，点开进下一层 */
  const folderRows = folders.map((folder) => (
    <CollectionFolderRow
      columnCount={columnCount}
      countUnit={countUnit}
      folder={folder}
      key={folder.key}
      onOpen={onOpenFolder}
    />
  ));

  /**
   * 一行的渲染：平铺与分组共用，免得同一份单元格写两遍。
   * 「已归档」标记只在平铺时补——分组时这一行就在「已归档」段里，段头已经说过了。
   */
  const renderRow = (row: NoteRow) => {
    /** 整行都是打开入口；文件名按钮自己 stopPropagation，避免点它时触发两次 */
    const open = () => {
      void onOpen(row.note.name);
    };

    /** 这一篇在仓库里的相对路径：行锚点、复制与置物架条目都用它 */
    const relativePath = getNoteRelativePath(row.note.name);
    const masteredLabel =
      row.note.mastered && !hideCategory ? (
        <Badge className={styles.masteredBadge} color="teal" size="xs" variant="light">
          已归档
        </Badge>
      ) : null;

    return (
      <FreeTable.Tr
        className={styles.row}
        data-content-anchor={relativePath}
        key={row.note.name}
        onClick={open}
      >
        <FreeTable.Td className={styles.nameWidth}>
          <FreeTruncatedText
            className={styles.name}
            ellipsis="end"
            lines={2}
            onClick={open}
            text={row.note.name}
          />
        </FreeTable.Td>
        {hideCategory ? null : (
          <FreeTable.Td className={styles.categoryWidth}>
            <div className={styles.categoryCell}>
              <FreeTruncatedText
                className={styles.category}
                ellipsis="end"
                lines={2}
                text={row.categoryLabel}
              />
              {masteredLabel}
            </div>
          </FreeTable.Td>
        )}
        <FreeTable.Td className={cx(styles.timeWidth, styles.time)}>
          {row.nextReviewLabel || EMPTY_CELL}
        </FreeTable.Td>
        <FreeTable.Td className={cx(styles.timeWidth, styles.time)}>
          {row.updatedLabel || EMPTY_CELL}
        </FreeTable.Td>
        <FreeTable.Td>
          <FreeTruncatedText
            className={styles.topic}
            ellipsis="end"
            lines={2}
            text={row.topicLabel || EMPTY_CELL}
          />
        </FreeTable.Td>
        <FreeTable.ActionTd className={styles.actionWidth}>
          <FreeTable.ActionGroup>
            <NoteRowActions
              airdrop={{ name: row.note.name, source: 'english-notes' }}
              bare
              onToggleShelf={(sourceEl) =>
                onToggleShelf(row.note.name, sourceEl)
              }
              relativePath={relativePath}
              shelved={shelvedNoteKeys.has(row.note.name)}
            />
          </FreeTable.ActionGroup>
        </FreeTable.ActionTd>
      </FreeTable.Tr>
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
                icon={filtered ? 'searchOff' : 'inbox'}
                message={
                  filtered
                    ? '没有符合当前筛选条件的笔记'
                    : '笔记目录里还没有 Markdown 文件'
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
          {/* 段头行整行可点折叠：外观与箭头由 GroupHeader 给，行容器与 hover 由表格给 */}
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
    >
      <FreeTable.Thead>
        <FreeTable.Tr>
          <FreeTable.Th className={styles.nameWidth} scope="col">
            笔记
            {showCount ? (
              <span className={styles.count}>({rows.length})</span>
            ) : null}
          </FreeTable.Th>
          {hideCategory ? null : (
            <SortableTh
              className={styles.categoryWidth}
              label="分类"
              onSort={onSort}
              sort={sort}
              sortKey="category"
            />
          )}
          <SortableTh
            className={styles.timeWidth}
            label="下次复习"
            onSort={onSort}
            sort={sort}
            sortKey="nextReview"
          />
          <SortableTh
            className={styles.timeWidth}
            label="更新时间"
            onSort={onSort}
            sort={sort}
            sortKey="updated"
          />
          <FreeTable.Th scope="col">目标知识点</FreeTable.Th>
          <FreeTable.ActionTh className={styles.actionWidth} scope="col">
            操作
          </FreeTable.ActionTh>
        </FreeTable.Tr>
      </FreeTable.Thead>
      {renderBody()}
    </FreeTable>
  );
});

export default NotesTable;
