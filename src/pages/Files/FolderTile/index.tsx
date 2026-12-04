import { memo } from 'react';
import { Loader, Progress, UnstyledButton } from '@mantine/core';
import { IconFolderFilled } from '@tabler/icons-react';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';
import TileVeil from '@/components/feedback/TileVeil';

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
 * 点击进入下一层目录；hover 时盖上与文件瓦片同一份玻璃层，右上角浮出重命名 / 删除
 * 与「加入 / 移出待拖拽区」三个操作按钮（批量状态下只留后者）。
 * 图标随瓦片宽度自适应，高度与缩略图对齐（样式里定比例），不比图片 / 视频的图源小一圈。
 * 同时可作为拖拽源，也可作为其它条目拖入的目标。
 * 点开后到新目录回来之前本条目不可再点，计数位置显示「正在打开…」；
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
    onRequestDelete,
    onTogglePending,
    pending = false,
    tipOff = false,
  }: FolderTileProps) => {
    const dropVisual = dropActive || progress !== null;

    return (
    <div
      className={cx(
        styles.wrapper,
        dragging && styles.dragging,
        dropActive && styles.dropActive,
        dropBlocked && styles.dropBlocked,
        pending && styles.pending,
        progress !== null && styles.moving,
      )}
      data-entry-path={folder.path}
      draggable
      onDragEnd={onDragEnd}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDragStart={(event) => {
        writeDragPayload(event.dataTransfer, [folder.path]);
        onDragStartEntry?.();
      }}
      onDrop={onDrop}
    >
      <TileVeil />
      {/*
       * 落点 / 搬家态的轮廓框独立成一层：盖在图标、玻璃层之上，四边都画得到，
       * 不会被图源盒的 `overflow: hidden` 或内部子元素盖住上下边。
       * 用 data 属性挂定位锚点：SCSS Module 类名是哈希的，DOM 探查时只认属性；
       * 描边规则仍落在 `.dropFrame` 类上。
       */}
      {dropVisual ? <span aria-hidden="true" className={styles.dropFrame} data-drop-frame /> : null}
      {dropActive ? <span className={styles.dropHint}>松开即移入</span> : null}
      <UnstyledButton
        aria-label={`打开文件夹 ${folder.name}`}
        className={styles.tile}
        disabled={loading}
        onClick={() => onOpen(folder.path)}
        type="button"
      >
        <span
          className={cx(styles.media, iconSize !== undefined && styles.mediaFixed)}
        >
          <IconFolderFilled
            aria-hidden="true"
            className={styles.icon}
            size={DEFAULT_TILE_MEDIA_SIZE}
            stroke={1.2}
            style={iconSize === undefined ? undefined : { height: iconSize, width: iconSize }}
            viewBox={FOLDER_ICON_VIEWBOX}
          />
        </span>
        <span className={styles.body}>
          <FreeTruncatedText
            className={styles.name}
            disabled={tipOff}
            ellipsis="end"
            lines={2}
            position="top"
            text={folder.name}
          />
          <span className={styles.count}>
            {dropBlocked ? HINT_BLOCKED : renderFolderMeta(folder, loading, progress, metaCount)}
          </span>
        </span>
      </UnstyledButton>

      {progress === null ? null : (
        <Progress
          aria-label="移动进度"
          className={styles.moveBar}
          radius="xl"
          size={4}
          striped
          value={
            progress.total === 0
              ? 0
              : Math.round((progress.done / progress.total) * 100)
          }
        />
      )}

      <EntryTileActions
        className={styles.actions}
        kind="folder"
        onEdit={() => onEdit?.()}
        onRequestDelete={() => onRequestDelete?.()}
        onTogglePending={onTogglePending}
        onlyPending={hideActions}
        pending={pending}
      />
    </div>
    );
  },
);

export default FolderTile;
