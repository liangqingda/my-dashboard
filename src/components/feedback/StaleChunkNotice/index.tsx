import { useSyncExternalStore } from 'react';
import { Loader, Text } from '@mantine/core';

import { isStaleChunkPending, subscribeStaleChunk } from '@/utils/chunk-load';

import styles from './index.scss';

/**
 * 「这一页的代码已经换了一版」的兜底提示。
 *
 * 懒加载 chunk 取不到时由 `@/utils/chunk-load` 的 `loadChunk` 翻起：先出这块提示，
 * 1 秒后整页重载拿新名单。取不到的可能是用户正看着的页面（架窗、弹窗里的预览也一样），
 * 所以铺满整屏，不留给下面的壳层露出来的机会。
 */
const StaleChunkNotice = () => {
  const pending = useSyncExternalStore(
    subscribeStaleChunk,
    isStaleChunkPending,
  );

  if (!pending) {
    return null;
  }

  return (
    <div aria-label="页面资源已更新" className={styles.notice} role="status">
      <Loader size="sm" />
      <Text size="sm">页面资源已更新，正在自动刷新…</Text>
    </div>
  );
};

export default StaleChunkNotice;
