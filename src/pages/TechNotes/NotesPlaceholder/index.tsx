import { Skeleton } from '@mantine/core';

import type { NotesPlaceholderProps } from './types';

import styles from './index.scss';

/**
 * 列表的加载 / 空态占位：读取失败时不出空态——列表空可能是失败的结果，不能当成结论。
 */
const NotesPlaceholder = ({
  error,
  filtered,
  loading,
  total,
}: NotesPlaceholderProps) => {
  if (loading && total === 0) {
    return <Skeleton h={14} mt={8} w="64%" />;
  }

  if (loading || error !== null) {
    return null;
  }

  if (total === 0) {
    return (
      <p className={styles.empty}>
        {filtered
          ? '没有符合当前筛选条件的笔记'
          : '还没有记录：在 learn-tech 里跑一次 note.py add 就会出现在这里'}
      </p>
    );
  }

  return null;
};

export default NotesPlaceholder;
