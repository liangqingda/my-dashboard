/**
 * 相册状态占位：加载骨架、读取失败、空目录三种，页面正文在这里切。
 *
 * 骨架与真实网格同一套列宽规则，落位后不会跳一下；空目录额外说明可以在设置里换相册目录。
 */

import type { CSSProperties } from 'react';
import { Button, Skeleton, Text } from '@mantine/core';

import { SKELETON_TILE_COUNT } from '../constants';

import type { AlbumStatesProps } from './types';

import styles from './index.scss';

/** 稳定的骨架下标：避免每次渲染重新造数组 */
const SKELETON_KEYS = Array.from(
  { length: SKELETON_TILE_COUNT },
  (_, index) => index,
);

const AlbumStates = ({
  empty,
  error,
  loading,
  onRetry,
  tileWidth,
}: AlbumStatesProps) => {
  if (error !== null) {
    return (
      <div className={styles.state}>
        <Text className={styles.title} size="sm">
          相册读取失败
        </Text>
        <Text className={styles.detail}>{error}</Text>
        <Button onClick={onRetry} size="compact-sm" variant="default">
          重试
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={styles.skeletonGrid}
        style={{ '--album-tile-width': `${tileWidth}px` } as CSSProperties}
      >
        {SKELETON_KEYS.map((key) => (
          <Skeleton className={styles.skeleton} key={key} radius="sm" />
        ))}
      </div>
    );
  }

  if (empty) {
    return (
      <div className={styles.state}>
        <Text className={styles.title} size="sm">
          这里还没有照片和视频
        </Text>
        <Text className={styles.detail}>
          换一个相册目录，或把媒体放进当前目录后再刷新。
        </Text>
      </div>
    );
  }

  return null;
};

export default AlbumStates;
