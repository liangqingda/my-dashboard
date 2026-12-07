import { memo } from 'react';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';

import { EMPTY_CELL } from '../constants';
import NoteRowActions from '../NoteRowActions';
import type { NoteSortKey, NotesSort } from '../types';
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
 */
const NotesTable = memo(({
  rows,
  loading,
  filtered,
  dockedNoteKeys,
  onOpen,
  onSort,
  onToggleDock,
  sort,
}: NotesTableProps) => {
  /** 首次读取还没有行，先不报 0，避免「笔记 (0)」这种误导 */
  const showCount = !(loading && rows.length === 0);

  return (
    <FreeTable tabularNums>
      <FreeTable.Thead>
        <FreeTable.Tr>
          <FreeTable.Th scope="col">
            笔记
            {showCount ? (
              <span className={styles.count}>({rows.length})</span>
            ) : null}
          </FreeTable.Th>
          <FreeTable.Th scope="col">目标知识点</FreeTable.Th>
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
      <FreeTable.Tbody>
        {rows.length > 0 ? (
          rows.map((row) => {
            /** 整行都是打开入口；文件名按钮自己 stopPropagation，避免点它时触发两次 */
            const open = () => {
              void onOpen(row.note.name);
            };

            /** 这一篇在仓库里的相对路径：行锚点、复制与程序坞条目都用它 */
            const relativePath = getNoteRelativePath(row.note.name);

            return (
              <FreeTable.Tr
                className={styles.row}
                data-content-anchor={relativePath}
                key={row.note.name}
                onClick={open}
              >
                <FreeTable.Td>
                  <FreeTruncatedText
                    className={styles.name}
                    ellipsis="end"
                    onClick={open}
                    text={row.note.name}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.topic}>
                  <FreeTruncatedText
                    className={styles.topic}
                    ellipsis="end"
                    text={row.topicLabel || EMPTY_CELL}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.categoryWidth}>
                  <FreeTruncatedText
                    className={styles.category}
                    ellipsis="end"
                    text={row.categoryLabel}
                  />
                </FreeTable.Td>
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
          })
        ) : (
          <FreeTable.Tr>
            <FreeTable.Td colSpan={6}>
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
        )}
      </FreeTable.Tbody>
    </FreeTable>
  );
});

export default NotesTable;
