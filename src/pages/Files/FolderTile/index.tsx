import { memo } from 'react';
import { Loader, Progress } from '@mantine/core';
import { IconFolderFilled } from '@tabler/icons-react';

import TileVeil from '@/components/feedback/TileVeil';
import GridTile from '@/components/panels/GridTile';

import EntryTileActions from '../EntryTileActions';
import { DEFAULT_TILE_MEDIA_SIZE } from '../constants';
import { writeDragPayload } from '../utils/drag-image';

import type { FolderTileProps } from './types';

import styles from './index.scss';

/**
 * 文件夹图标的视图框：Tabler 原始 24×24 视图框里上下左都有大片空白（图形本身约 2–22 / 3–20），
 * 直接按原视图框画，图源盒子等高时图形会小一圈；这里裁到图形边界并留一点余量，让它在盒子高度内画满。
 */
const FOLDER_ICON_VIEWBOX = '1.8 2.8 20.4 17.4';

/** 禁用落点的说明：它自己在待拖拽区里，拖进去等于原地打转 */
const HINT_BLOCKED = '在待拖拽区里，不能放';

/**
 * 计数位内容：搬家时先说搬到第几条，取数期间换成进度，其余时候是条目数。
 */
const renderFolderMeta = (
  folder: FolderTileProps['folder'],
  loading: boolean,
  progress: FolderTileProps['progress'],
  metaCount?: number,
) => {
  if (progress !== undefined && progress !== null) {
    return (
      <>
        <Loader className={styles.spinner} size={10} />
        正在移动 {progress.done} / {progress.total}
      </>
    );
  }

  if (loading) {
    return (
      <>
        <Loader className={styles.spinner} size={10} />
        正在打开…
      </>
    );
  }

  const count = metaCount ?? folder.itemCount;

  return count > 0 ? `${count} 个项目` : '空文件夹';
};

/**
 * 网格里的一条子文件夹：蓝色文件夹图标居上，名称与直属条目数纵向排在图标下方并居中，
 * 点击进入下一层目录；hover 时盖上与文件瓦片同一份玻璃层，右上角浮出「用 VSCode 打开」
 * 「在访达中打开」、重命名、删除与「加入 / 移出待拖拽区」（批量状态下只留后者）。
 * 瓦片外壳（图源盒比例、名称两行、hover 放大、玻璃层与操作组显隐、拖拽与落点的态样）走公共
 * `GridTile`，这里只给图源、计数文案与页面自己的拖拽事件。
 * 计数只数直属条目，不递归子文件夹（与中间件口径一致）；
 * 名称最多两行，超出做尾部省略：瓦片宽度会在静止状态下变（设置面板调），尾部省略按当下宽度现量，
 * 宽度调小后不会涨成三、四行；hover 时给全量。
 */
const FolderTile = memo(
  ({
    dropActive = false,
    dropBlocked = false,
    dragging = false,
    folder,
    loading = false,
    metaCount,
    progress = null,
    onDragEnd,
    onDragLeave,
    onDragOver,
    onDrop,
    hideActions = false,
    iconSize,
    onDragStartEntry,
    onEdit,
    onOpen,
    onOpenInEditor,
    onOpenInFinder,
    onRequestDelete,
    onTogglePending,
    pending = false,
    tipOff = false,
  }: FolderTileProps) => (
    <GridTile
      actions={
        <EntryTileActions
          entry={folder}
          onEdit={() => onEdit?.()}
          onOpenFolderInEditor={onOpenInEditor}
          onOpenFolderInFinder={onOpenInFinder}
          onRequestDelete={() => onRequestDelete?.()}
          onTogglePending={onTogglePending}
          onlyPending={hideActions}
          pending={pending}
        />
      }
      ariaLabel={`打开文件夹 ${folder.name}`}
      containerProps={{
        'data-entry-path': folder.path,
        draggable: true,
        onDragEnd,
        onDragLeave,
        onDragOver,
        onDragStart: (event) => {
          writeDragPayload(event.dataTransfer, [folder.path]);
          onDragStartEntry?.();
        },
        onDrop,
      }}
      disabled={loading}
      footer={
        progress === null ? undefined : (
          <Progress
            aria-label="移动进度"
            radius="xl"
            size={4}
            striped
            value={
              progress.total === 0
                ? 0
                : Math.round((progress.done / progress.total) * 100)
            }
          />
        )
      }
      hint={dropActive ? '松开即移入' : undefined}
      label={folder.name}
      media={
        <IconFolderFilled
          aria-hidden="true"
          className={styles.icon}
          size={DEFAULT_TILE_MEDIA_SIZE}
          stroke={1.2}
          style={
            iconSize === undefined
              ? undefined
              : { height: iconSize, width: iconSize }
          }
          viewBox={FOLDER_ICON_VIEWBOX}
        />
      }
      mediaBox={iconSize === undefined ? 'fill' : 'compact'}
      meta={
        dropBlocked
          ? HINT_BLOCKED
          : renderFolderMeta(folder, loading, progress, metaCount)
      }
      metaTone="accent"
      onOpen={() => onOpen(folder.path)}
      overlay={<TileVeil />}
      state={{
        dragging,
        dropActive,
        dropBlocked,
        moving: progress !== null,
        pending,
      }}
      tipOff={tipOff}
    />
  ),
);

export default FolderTile;
