import { memo } from 'react';
import { Badge } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import CollectionFolderRow from '@/components/tables/CollectionFolderRow';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { EMPTY_CELL } from '../constants';
import { KIND_BADGE_COLORS } from '../utils/notes';

import type { NotesTableProps } from './types';

import styles from './index.scss';

/**
 * 表格平铺：一行一条（知识点 / 错题 / 练习记录）。
 *
 * 表格与网格看同一层：当前文件夹里的分类排成文件夹行（公共 `CollectionFolderRow`），
 * 点开进下一层，回上一层走页面顶部那条路径条。
 * 分类、类型、下次复习与更新时间都是单元格里的纯文字；表格外观（边框、表头吸顶、
 * 行 hover）由 `FreeTable` 统一给。「分类」「下次复习」「更新时间」三列标题可点切换排序。
 */
const NotesTable = memo(
  ({
    countUnit,
    filtered,
    folders,
    loading,
    onOpen,
    onOpenFolder,
    onSort,
    rows,
    sort,
  }: NotesTableProps) => {
    /** 首次读取还没有行，先不报 0，避免「条目 (0)」这种误导 */
    const showCount = !(loading && rows.length === 0);
    /** 这一层什么都没有：既没有文件夹也没有条目，才报空 */
    const isEmpty = rows.length === 0 && folders.length === 0;

    /** 文件夹行：分类排在这一层条目之前，点开进下一层 */
    const folderRows = folders.map((folder) => (
      <CollectionFolderRow
        columnCount={6}
        countUnit={countUnit}
        folder={folder}
        key={folder.key}
        onOpen={onOpenFolder}
      />
    ));

    /** 表格主体：这一层空着时按加载档给骨架 / 空态，否则平铺 */
    const renderBody = () => {
      if (isEmpty) {
        if (loading) {
          return <FreeTable.SkeletonRows columns={6} />;
        }

        return (
          <FreeTable.Tbody>
            <FreeTable.Tr>
              <FreeTable.Td colSpan={6}>
                <FreeEmpty
                  description={
                    filtered
                      ? undefined
                      : '在 learn-gov-job 里记一条，或跑一次 note.py add'
                  }
                  icon={filtered ? 'searchOff' : 'inbox'}
                  message={
                    filtered ? '没有符合当前筛选条件的条目' : '还没有公考笔记'
                  }
                />
              </FreeTable.Td>
            </FreeTable.Tr>
          </FreeTable.Tbody>
        );
      }

      return (
        <FreeTable.Tbody>
          {folderRows}
          {rows.map(
            ({ item, categoryLabel, kindLabel, nextReviewLabel, updatedLabel }) => (
              <FreeTable.Tr
                className={styles.row}
                data-content-anchor={item.name}
                key={item.name}
                onClick={() => onOpen(item.name)}
              >
                <FreeTable.Td className={styles.nameWidth}>
                  <FreeTruncatedText
                    className={styles.name}
                    ellipsis="end"
                    lines={2}
                    text={item.title}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.categoryWidth}>
                  <FreeTruncatedText
                    className={styles.category}
                    ellipsis="end"
                    lines={2}
                    text={categoryLabel || EMPTY_CELL}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.kindWidth}>
                  <span className={styles.kindCell}>
                    <Badge
                      color={KIND_BADGE_COLORS[item.kind]}
                      size="xs"
                      variant="light"
                    >
                      {kindLabel}
                    </Badge>
                    {item.mastered ? (
                      <Badge color="teal" size="xs" variant="light">
                        已掌握
                      </Badge>
                    ) : null}
                  </span>
                </FreeTable.Td>
                <FreeTable.Td className={styles.dueWidth}>
                  <span className={styles.due}>{nextReviewLabel}</span>
                </FreeTable.Td>
                <FreeTable.Td className={styles.reviewWidth}>
                  <span className={styles.review}>
                    {item.reviewCount === 0
                      ? '未复习'
                      : `${item.reviewCount} 次${
                          item.streak > 0 ? ` · 连 ${item.streak}` : ''
                        }`}
                  </span>
                </FreeTable.Td>
                <FreeTable.Td className={styles.timeWidth}>
                  <span className={styles.time}>{updatedLabel || EMPTY_CELL}</span>
                </FreeTable.Td>
              </FreeTable.Tr>
            ),
          )}
        </FreeTable.Tbody>
      );
    };

    return (
      <FreeTable
        loading={loading && (rows.length > 0 || folders.length > 0)}
        tabularNums
      >
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th className={styles.nameWidth} scope="col">
              条目
              {showCount ? <span className={styles.count}>({rows.length})</span> : null}
            </FreeTable.Th>
            <SortableTh
              className={styles.categoryWidth}
              label="分类"
              onSort={onSort}
              sort={sort}
              sortKey="category"
            />
            <FreeTable.Th className={styles.kindWidth} scope="col">
              类型
            </FreeTable.Th>
            <SortableTh
              className={styles.dueWidth}
              label="下次复习"
              onSort={onSort}
              sort={sort}
              sortKey="nextReview"
            />
            <FreeTable.Th className={styles.reviewWidth} scope="col">
              复习
            </FreeTable.Th>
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

export default NotesTable;
