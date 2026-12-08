import { memo } from 'react';
import { Badge } from '@mantine/core';

import NoteRowActions from '@/components/buttons/NoteRowActions';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import GroupHeader from '@/components/panels/GroupHeader';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';

import { EMPTY_CELL } from '../constants';
import type { NoteRow, NoteSortKey, NotesSort } from '../types';
import { getNoteRelativePath } from '../utils/notes';

import type { NotesTableProps } from './types';
import SortHeader from './SortHeader';

import styles from './index.scss';

/** 当前排序落到 aria-sort 的取值；未激活的列是 none */
const ariaSortOf = (
  sort: NotesSort,
  key: NoteSortKey,
): 'ascending' | 'descending' | 'none' => {
  if (sort.key !== key) {
    return 'none';
  }

  return sort.direction === 'asc' ? 'ascending' : 'descending';
};

/**
 * 表格平铺：一行一篇笔记，分类（列标题来自记录仓库的分类清单）只是
 * 「分类」单元格的内容，不再当列标题。分类、下次复习与更新时间三列标题可点击切换排序。
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只管列宽与内容。
 *
 * 分组显示时多一层段头行：段序跟看板列（分类清单顺序），已掌握固定最后一段，
 * 段内沿用表头的排序——切段只决定「哪一段先出现」，不另排一套顺序。
 * 一段一个组体（`FreeTable.GroupBody`），段头行放组体第一行，悬浮段内任意行时段头跟着变主色；
 * 段头走公共 `GroupHeader`（与文件页 / 服务页同一颗），整行可点折叠；分类已由段头承担，
 * 分组时「分类」列与「已掌握」徽标一起收起，不再逐行重复。
 */
const NotesTable = memo(({
  rows,
  groups,
  collapsedGroups,
  loading,
  filtered,
  dockedNoteKeys,
  onOpen,
  onSort,
  onToggleDock,
  onToggleGroup,
  sort,
}: NotesTableProps) => {
  /** 首次读取还没有行，先不报 0，避免「笔记 (0)」这种误导 */
  const showCount = !(loading && rows.length === 0);

  /** 分组时收起「分类」列：段头已经写着分类，单元格再重复一遍只是白占宽度 */
  const hideCategory = groups !== null;
  /** 空态行的合并列数：跟着当前列数走，别让空态把表头撑出缺口 */
  const columnCount = hideCategory ? 5 : 6;

  /**
   * 一行的渲染：平铺与分组共用，免得同一份单元格写两遍。
   * 「已掌握」标记只在平铺时补——分组时这一行就在「已掌握」段里，段头已经说过了。
   */
  const renderRow = (row: NoteRow) => {
    /** 整行都是打开入口；文件名按钮自己 stopPropagation，避免点它时触发两次 */
    const open = () => {
      void onOpen(row.note.name);
    };

    /** 这一篇在仓库里的相对路径：行锚点、复制与程序坞条目都用它 */
    const relativePath = getNoteRelativePath(row.note.name);
    const masteredLabel =
      row.note.mastered && !hideCategory ? (
        <Badge className={styles.masteredBadge} color="teal" size="xs" variant="light">
          已掌握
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
            onClick={open}
            text={row.note.name}
          />
        </FreeTable.Td>
        <FreeTable.Td>
          <FreeTruncatedText
            className={styles.topic}
            ellipsis="end"
            text={row.topicLabel || EMPTY_CELL}
          />
        </FreeTable.Td>
        {hideCategory ? null : (
          <FreeTable.Td className={styles.categoryWidth}>
            <div className={styles.categoryCell}>
              <FreeTruncatedText
                className={styles.category}
                ellipsis="end"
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
        <FreeTable.ActionTd className={styles.actionWidth}>
          <FreeTable.ActionGroup>
            <NoteRowActions
              bare
              docked={dockedNoteKeys.has(row.note.name)}
              onToggleDock={(sourceEl) =>
                onToggleDock(row.note.name, sourceEl)
              }
              relativePath={relativePath}
            />
          </FreeTable.ActionGroup>
        </FreeTable.ActionTd>
      </FreeTable.Tr>
    );
  };

  /** 表格主体：没行就给空态；分组时一段一个组体，否则平铺 */
  const renderBody = () => {
    if (rows.length === 0) {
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
      return <FreeTable.Tbody>{rows.map(renderRow)}</FreeTable.Tbody>;
    }

    return groups.map((group) => {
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
    });
  };

  return (
    <FreeTable tabularNums>
      <FreeTable.Thead>
        <FreeTable.Tr>
          <FreeTable.Th className={styles.nameWidth} scope="col">
            笔记
            {showCount ? (
              <span className={styles.count}>({rows.length})</span>
            ) : null}
          </FreeTable.Th>
          <FreeTable.Th scope="col">目标知识点</FreeTable.Th>
          {hideCategory ? null : (
            <FreeTable.Th
              aria-sort={ariaSortOf(sort, 'category')}
              className={styles.categoryWidth}
              scope="col"
            >
              <SortHeader
                label="分类"
                onSort={onSort}
                sort={sort}
                sortKey="category"
              />
            </FreeTable.Th>
          )}
          <FreeTable.Th
            aria-sort={ariaSortOf(sort, 'nextReview')}
            className={styles.timeWidth}
            scope="col"
          >
            <SortHeader
              label="下次复习"
              onSort={onSort}
              sort={sort}
              sortKey="nextReview"
            />
          </FreeTable.Th>
          <FreeTable.Th
            aria-sort={ariaSortOf(sort, 'updated')}
            className={styles.timeWidth}
            scope="col"
          >
            <SortHeader
              label="更新时间"
              onSort={onSort}
              sort={sort}
              sortKey="updated"
            />
          </FreeTable.Th>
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
