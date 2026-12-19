/**
 * 列表区的三种「还没有内容」状态：读目录失败、首次 / 切目录加载中、空态与未选目录的引导。
 * 只负责按状态挑一档渲染，取数与判定都在页面里。
 */

import type { CSSProperties } from 'react';
import { useRef } from 'react';
import { Alert, Button, Group, Skeleton, Text } from '@mantine/core';

import { useSkeletonTileCount } from '@/hooks/useSkeletonTileCount';

import styles from './index.scss';

/** 列表状态的入参：四种状态互斥，页面只挑其中一种传 true */
export type FilesStatesProps = {
  /** 读目录失败的原因；null 表示没失败 */
  error: string | null;
  /** 错误条标题：读目录与选目录是两种失败，由页面给 */
  errorTitle: string;
  /** 首次 / 切目录还没拿到结果，按网格形状给骨架 */
  gridSkeleton: boolean;
  /** 同上，按表格形状给骨架 */
  tableSkeleton: boolean;
  /** 还没选过目录：引导先填路径 */
  prompt: boolean;
  /** 网格瓦片宽度（px）：骨架按它折列，真实网格由同一基准均分铺满 */
  tileWidth: number;
  /** 失败后重试 */
  onRetry: () => void;
};

const FilesStates = ({
  error,
  errorTitle,
  gridSkeleton,
  onRetry,
  prompt,
  tableSkeleton,
  tileWidth,
}: FilesStatesProps) => {
  /** 骨架网格容器：块数按它的宽度折算（两行零两块），瓦片宽度跟随设置 */
  const gridRef = useRef<HTMLDivElement>(null);
  const skeletonCount = useSkeletonTileCount({
    enabled: gridSkeleton,
    minTileWidth: tileWidth,
    targetRef: gridRef,
  });

  return (
    <>
      {error !== null ? (
        <Alert className={styles.error} color="red" title={errorTitle}>
          <Group gap="sm" justify="space-between" wrap="nowrap">
            <Text size="xs">{error}</Text>
            <Button onClick={onRetry} size="xs" variant="light">
              重试
            </Button>
          </Group>
        </Alert>
      ) : null}

      {gridSkeleton ? (
        <div
          className={styles.gridSkeleton}
          ref={gridRef}
          style={{ '--tile-width': `${tileWidth}px` } as CSSProperties}
        >
          {Array.from({ length: skeletonCount }, (_, tile) => (
            <Skeleton height={112} key={tile} />
          ))}
        </div>
      ) : null}

      {tableSkeleton ? <Skeleton height={220} /> : null}

      {prompt ? (
        <Text className={styles.empty} size="sm">
          点「打开」选择要浏览的本地目录，或从收藏目录进入
        </Text>
      ) : null}
    </>
  );
};

export default FilesStates;
