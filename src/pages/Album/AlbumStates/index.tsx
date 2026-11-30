/**
 * 相册状态占位：加载骨架、未授权、读取失败、图库为空四种，页面正文在这里切。
 *
 * 未授权单独成一态：图库受系统隐私保护（TCC），没拿到完全磁盘访问权限时读不到，
 * 这里直接给授权步骤，而不是让用户对着一句「读取失败」猜。
 * 骨架与真实网格同一套列宽规则，落位后不会跳一下。
 */

import type { CSSProperties } from 'react';
import { Button, Skeleton, Text } from '@mantine/core';

import { SKELETON_TILE_COUNT } from '../constants';

import type { AlbumStatesProps } from './types';

import styles from './index.scss';

/** 第二条：认出拉起 dev server 的应用就点名，认不出才给通用说法 */
const permissionAppHint = (app: string | null): string =>
  app === null
    ? '在列表里找到你用来启动 dev server 的那个应用（认不出是哪个就用「+」手动添加）'
    : `勾选「${app}.app」（dev server 由它启动）`;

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
  permission,
  permissionApp,
  tileWidth,
}: AlbumStatesProps) => {
  if (permission) {
    return (
      <div className={styles.state}>
        <Text className={styles.title} size="sm">
          需要访问「照片」图库
        </Text>
        <Text className={styles.detail}>
          系统只允许「照片」App 自己和拿到「完全磁盘访问权限」的应用读取图库。授权后回到这里重试：
        </Text>
        <ol className={styles.steps}>
          <li>打开「系统设置」→「隐私与安全性」→「完全磁盘访问权限」</li>
          <li>{permissionAppHint(permissionApp)}</li>
          <li>完全退出并重新打开它，再点下面的「重试」</li>
        </ol>
        <Button onClick={onRetry} size="compact-sm" variant="default">
          重试
        </Button>
      </div>
    );
  }

  if (error !== null) {
    return (
      <div className={styles.state}>
        <Text className={styles.title} size="sm">
          图库读取失败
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
          图库里还没有照片和视频
        </Text>
        <Text className={styles.detail}>
          先在「照片」App 里导入照片或视频，再回来刷新。
        </Text>
      </div>
    );
  }

  return null;
};

export default AlbumStates;
