import { memo } from 'react';
import { Skeleton } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import LoadingMask from '@/components/feedback/LoadingMask';

import type { NotesBoardProps } from './types';
import NoteItem from './NoteItem';

import styles from './index.scss';

/** 首屏骨架行：一屏能看到的条数，读到内容后整块换成真实列 */
const SKELETON_ROWS = [0, 1, 2, 3, 4];

/**
 * 分列看板：一类一列，列内独立滚动；hover 到某一列时这一列变宽，
 * 被省略号截断的标题就能整行露出来。列标题带分类自带的 emoji。
 */
const NotesBoard = memo(
  ({ columns, loading, error, filtered, onOpen }: NotesBoardProps) => {
    /** 板上真正展示的条目数：0 才说明整目录为空 */
    const total = columns.reduce((sum, column) => sum + column.items.length, 0);
    /** 首次读取还没数据，先不报 0，避免「资料分析 (0)」这种误导 */
    const showCount = !(loading && total === 0);

    /** 空态只在拿到结果后出：读取中 / 失败时不出「还没有笔记」的结论 */
    const showEmpty = !loading && error === null;

    // 首屏还没读到任何列：先按行铺一屏骨架，别让整块区域空白
    if (loading && columns.length === 0) {
      return (
        <div className={styles.board}>
          <section className={styles.column}>
            <div className={styles.skeleton}>
              {SKELETON_ROWS.map((row) => (
                <Skeleton height={28} key={row} />
              ))}
            </div>
          </section>
        </div>
      );
    }

    // 一条都没有时给一处总空态，不在每一列重复同一句话
    if (showEmpty && total === 0) {
      return (
        <div className={styles.board}>
          <section className={styles.column}>
            <FreeEmpty
              icon={filtered ? 'searchOff' : 'inbox'}
              message={
                filtered
                  ? '没有符合当前筛选条件的条目'
                  : '笔记目录里还没有 Markdown 文件'
              }
            />
          </section>
        </div>
      );
    }

    return (
      <div className={styles.board}>
        {columns.map((column) => (
          <section className={styles.column} key={column.key}>
            <h3 className={styles.columnTitle}>
              {column.icon ? `${column.icon} ` : ''}
              {column.name}
              {showCount ? (
                <span className={styles.columnCount}>({column.items.length})</span>
              ) : null}
            </h3>
            <div className={styles.columnBody}>
              {column.items.length === 0 && showEmpty ? (
                <FreeEmpty
                  compact
                  icon={filtered ? 'searchOff' : 'inbox'}
                  message={filtered ? '这一列没有符合条件的条目' : '这一列还没有笔记'}
                />
              ) : null}

              {column.items.length > 0 ? (
                <ul className={styles.list}>
                  {column.items.map((item) => (
                    <NoteItem item={item} key={item.name} onOpen={onOpen} />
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
  },
);

export default NotesBoard;
