import { memo } from 'react';
import { Badge } from '@mantine/core';

import NoteRowActions from '@/components/buttons/NoteRowActions';
import FreeEmpty from '@/components/feedback/FreeEmpty';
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
 * 操作列与英语笔记表格同一份（`NoteRowActions`）：置物架那颗按这一篇在不在架里换去向，
 * 复制那颗给相对路径；列宽按两颗 sm 按钮预留。
 *
 * 表格与网格看同一层：当前文件夹里的分类组 / 分类排成文件夹行（公共 `CollectionFolderRow`），
 * 点开进下一层，回上一层走页面顶部那条路径条。文件夹行排在笔记行之前，占满整行。
 *
 * 这三个页面不分段：条目就是记录本身，分类已由文件夹承担，不再按条目类型切组。
 */
const NotesTable = memo(
  ({
    categoryLabels,
    countUnit,
    shelvedNoteKeys,
    emptyMessage,
    filtered,
    folders,
    label,
    loading,
    onOpen,
    onOpenFolder,
    onSort,
    onToggleShelf,
    rows,
    sort,
    viewportRef,
  }: NotesTableProps) => {
    /** 首次读取还没有行，先不报 0，避免「笔记 (0)」这种误导 */
    const showCount = !(loading && rows.length === 0);

    /** 空态行的合并列数：跟着当前列数走，别让空态把表头撑出缺口 */
    const columnCount = 6;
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

    /** 一行的渲染 */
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
        <FreeTable.Td>
          <FreeTruncatedText
            className={styles.summary}
            ellipsis="end"
            lines={2}
            text={record.summary || EMPTY_CELL}
          />
        </FreeTable.Td>
        <FreeTable.ActionTd className={styles.actionWidth}>
          <FreeTable.ActionGroup>
            <NoteRowActions
              airdrop={{ name: record.note, source: 'tech' }}
              bare
              onToggleShelf={(sourceEl) => onToggleShelf(record, sourceEl)}
              relativePath={record.note}
              shelved={shelvedNoteKeys.has(record.title)}
            />
          </FreeTable.ActionGroup>
        </FreeTable.ActionTd>
      </FreeTable.Tr>
    );

    /** 表格主体：这一层空着时按加载档给骨架 / 空态，否则文件夹行在前、笔记行在后 */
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
                  message={emptyMessage}
                />
              </FreeTable.Td>
            </FreeTable.Tr>
          </FreeTable.Tbody>
        );
      }

      return (
        <FreeTable.Tbody>
          {folderRows}
          {rows.map(renderRow)}
        </FreeTable.Tbody>
      );
    };

    return (
      <FreeTable
        loading={loading && (rows.length > 0 || folders.length > 0)}
        tabularNums
        viewportRef={viewportRef}
      >
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th className={styles.nameWidth} scope="col">
              {label}
              {showCount ? (
                <span className={styles.count}>({rows.length})</span>
              ) : null}
            </FreeTable.Th>
            <FreeTable.Th className={styles.categoryWidth} scope="col">
              分类
            </FreeTable.Th>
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
            <FreeTable.Th scope="col">
              描述
            </FreeTable.Th>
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
