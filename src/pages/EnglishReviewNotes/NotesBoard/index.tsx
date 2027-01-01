import { memo } from 'react';
import type { ReactNode } from 'react';
import { Skeleton } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import LoadingMask from '@/components/feedback/LoadingMask';

import type { NotesBoardProps } from './types';
import NoteItem from './NoteItem';

import styles from './index.scss';

/** 首屏骨架行：一屏能看到的条数，读到内容后整块换成真实列 */
const SKELETON_ROWS = [0, 1, 2, 3, 4];

/**
 * 分列看板：一类一列，列内独立滚动，默认只露出文件名；
 * hover 到某一列时这一列平滑变宽，被省略号截断的完整文件名就能整行露出来。
 */
const NotesBoard = memo(({
  columns,
  loading,
  error,
  filtered,
  shelvedNoteKeys,
  onOpen,
  onToggleShelf,
}: NotesBoardProps) => {
  /** 板上真正展示的笔记数：0 才说明整目录为空 */
  const total = columns.reduce((sum, column) => sum + column.notes.length, 0);
  /** 首次读取还没数据，先不报 0，避免「错题 (0)」这种误导 */
  const showCount = !(loading && total === 0);

  /** 空态只在拿到结果后出：读取中 / 失败时不出「还没有笔记」的结论 */
  const showEmpty = !loading && error === null;

  // 一列都没有时（分类清单和笔记都还读不到）也要给出加载 / 空态，否则整块区域是空白
  if (columns.length === 0) {
    let content: ReactNode = null;

    if (loading) {
      content = (
        <div className={styles.skeleton}>
          {SKELETON_ROWS.map((row) => (
            <Skeleton height={28} key={row} />
          ))}
        </div>
      );
    } else if (showEmpty) {
      content = (
        <FreeEmpty
          icon={filtered ? 'searchOff' : 'inbox'}
          message={
            filtered
              ? '没有符合当前筛选条件的笔记'
              : '笔记目录里还没有 Markdown 文件'
          }
        />
      );
    }

    return (
      <div className={styles.board}>
        <section className={styles.column}>{content}</section>
      </div>
    );
  }

  return (
    <div className={styles.board}>
      {columns.map((column) => (
        <section className={styles.column} key={column.key}>
          <h3 className={styles.columnTitle}>
            {column.label}
            {showCount ? (
              <span className={styles.columnCount}>({column.notes.length})</span>
            ) : null}
          </h3>
          <div className={styles.columnBody}>
            {column.notes.length === 0 && showEmpty ? (
              <FreeEmpty
                compact
                icon={filtered ? 'searchOff' : 'inbox'}
                message={
                  filtered ? '这一列没有符合条件的笔记' : '这一列还没有笔记'
                }
              />
            ) : null}

            {column.notes.length > 0 ? (
              <ul className={styles.list}>
                {column.notes.map((note) => (
                  <NoteItem
                    category={column.key}
                    key={note.name}
                    note={note}
                    onOpen={onOpen}
                    onToggleShelf={onToggleShelf}
                    shelved={shelvedNoteKeys.has(note.name)}
                  />
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ))}
      {/* 已有旧列再取数：盖毛玻璃遮罩，列内容与滚动位置都留在下面 */}
      <LoadingMask visible={loading && total > 0} />
    </div>
  );
});

export default NotesBoard;
