import { memo } from 'react';
import { Badge } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { EMPTY_CELL } from '../constants';
import { KIND_BADGE_COLORS } from '../utils/notes';

import type { NotesTableProps } from './types';

import styles from './index.scss';

/**
 * 表格平铺：一行一条（知识点 / 错题 / 练习记录）。
 * 分类、类型、下次复习与更新时间都是单元格里的纯文字；表格外观（边框、表头吸顶、
 * 行 hover）由 `FreeTable` 统一给。「分类」「下次复习」「更新时间」三列标题可点切换排序。
 */
const NotesTable = memo(
  ({ rows, sort, onSort, loading, filtered, onOpen }: NotesTableProps) => {
    /** 首次读取还没有行，先不报 0，避免「条目 (0)」这种误导 */
    const showCount = !(loading && rows.length === 0);

    /** 表格主体：没行时按加载档给骨架 / 空态，否则平铺 */
    const renderBody = () => {
      if (rows.length === 0) {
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
                    text={item.title}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.categoryWidth}>
                  <FreeTruncatedText
                    className={styles.category}
                    ellipsis="end"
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
      <FreeTable loading={loading && rows.length > 0} tabularNums>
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
