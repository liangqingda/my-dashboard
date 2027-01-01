/**
 * 瓦片 / 表格行右上角的操作按钮组。
 *
 * **哪几颗按钮由 `entry` 派生，判定只在这里一份**：视图（网格瓦片、表格行）只提供回调，
 * 不再各自判「这是不是图片 / 视频 / 系统应用」。以前两套视图各写一遍，结果表格漏了置物架、
 * 系统应用多了一颗卸载——同一件事写两遍就一定会漂。
 *
 * 规则：
 * - 文件夹：用 VSCode 打开 / 在访达中打开（视图给了回调才画）+ 重命名 + 删除，
 *   另有可选的「加入 / 移出待拖拽区」；
 * - 文件：重命名 + 删除；图片另有墙纸 / 网站背景；图片与视频另有置物架（一颗，按条目状态换去向）；
 *   每个文件都有一颗隔空投送（非 macOS / 纯静态托管由那颗按钮自己收掉，文件夹与应用没有——只投文件）；
 * - 应用：只有卸载；系统自带应用整组不画（别给一颗删不掉的卸载）。
 *
 * 其余：图标按钮 `sm` 档 + 16px；瓦片形态坐在公共 `TileActionBar` 的深底片上（按钮传 `tipDark`），
 * 表格形态给 `bare` 裸排、常态可见、普通自适应色。点击各自吞掉冒泡，避免触发瓦片本体的打开行为。
 */

import { memo } from 'react';
import type { ReactNode } from 'react';
import {
  IconBackground,
  IconBrandFinder,
  IconBrandVscode,
  IconDragDrop,
  IconPencil,
  IconTrash,
  IconWallpaper,
  IconWindowMinimize,
  IconWindowOff,
} from '@tabler/icons-react';

import AirDropButton from '@/components/buttons/AirDropButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import TileActionBar from '@/components/panels/TileActionBar';
import { cx } from '@/utils/cx';

import { ENTRY_KIND_LABELS } from '../constants';
import VideoOpenButton from '../VideoOpenButton';

import type { EntryTileActionsProps, EntryTileKind } from './types';

import styles from './index.scss';

/** 浮层按钮里的图标尺寸：跟着 `sm` 档按钮走 */
const ACTION_ICON_SIZE = 16;

/**
 * 飞入置物架的起点：网格里整张瓦片就是起点；表格里整行是 `<tr>`，拷成固定定位的浮块会散架，
 * 行内名称格带 `data-shelf-source`，改从那一块起飞。
 */
const shelfSourceOf = (el: HTMLElement): HTMLElement | null => {
  const entry = el.closest<HTMLElement>('[data-entry-path]');

  return entry?.querySelector<HTMLElement>('[data-shelf-source]') ?? entry;
};

const EntryTileActions = memo(
  ({
    bare = false,
    shelved = false,
    entry,
    externalApp,
    onEdit,
    onMinimizeToShelf,
    onOpenExternal,
    onOpenFolderInEditor,
    onOpenFolderInFinder,
    onRemoveFromShelf,
    onRequestDelete,
    onSetSiteBackground,
    onSetWallpaper,
    onTogglePending,
    onlyPending = false,
    pending = false,
    className,
  }: EntryTileActionsProps) => {
    /** 条目形态从本体派生：视图不再传 kind，也就不存在两边各判一次 */
    const isFile = 'category' in entry;
    const isApp = 'system' in entry;
    let kind: EntryTileKind = 'folder';

    if (isApp) {
      kind = 'app';
    } else if (isFile) {
      kind = 'file';
    }

    const label = ENTRY_KIND_LABELS[kind];
    const isMedia =
      isFile && (entry.category === 'image' || entry.category === 'video');
    const isImage = isFile && entry.category === 'image';
    const isVideo = isFile && entry.category === 'video';
    /** 瓦片压在缩略图上用媒体浅字档；表格裸排走普通自适应色，不固定浅字 */
    const isOnMedia = !bare;

    /** 系统自带应用只展示与打开：整组不画 */
    if (isApp && entry.system) {
      return null;
    }

    /** 置物架那颗按钮只有一颗，按条目状态换去向；图片 / 视频才有 */
    let shelfAction: ReactNode = null;

    if (isMedia && shelved && onRemoveFromShelf) {
      shelfAction = (
        <FreeIconAction
          label="从置物架移除"
          onClick={(event) => {
            event.stopPropagation();
            onRemoveFromShelf();
          }}
          size="sm"
          tipDark={isOnMedia}
          tone="ok"
        >
          <IconWindowOff size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );
    } else if (isMedia && onMinimizeToShelf) {
      shelfAction = (
        <FreeIconAction
          label="加入置物架"
          onClick={(event) => {
            event.stopPropagation();
            onMinimizeToShelf(shelfSourceOf(event.currentTarget));
          }}
          size="sm"
          tipDark={isOnMedia}
        >
          <IconWindowMinimize size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );
    }

    /**
     * 文件夹的外部入口：交给 VSCode（整层挂成工作目录）或在访达里打开。
     * 文件点整张瓦片就是交给 VSCode，不必再来一颗；应用包没有这两个去处。
     */
    const editorAction =
      kind === 'folder' && onOpenFolderInEditor !== undefined ? (
        <FreeIconAction
          label={`用 VSCode 打开文件夹 ${entry.name}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpenFolderInEditor();
          }}
          size="sm"
          tipDark={isOnMedia}
          tooltipLabel="用 VSCode 打开"
        >
          <IconBrandVscode size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      ) : null;

    const finderAction =
      kind === 'folder' && onOpenFolderInFinder !== undefined ? (
        <FreeIconAction
          label={`在访达中打开文件夹 ${entry.name}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpenFolderInFinder();
          }}
          size="sm"
          tipDark={isOnMedia}
          tooltipLabel="在访达中打开"
        >
          <IconBrandFinder size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      ) : null;

    /**
     * 待拖拽区那一颗：不在批次里是「加入」，已在里面换成「移出」并亮成强调色——
     * 与两扇预览里的同一颗同一口径；瓦片这一侧不必再按修饰键才能攒批。
     */
    const pendingAction =
      onTogglePending === undefined ? null : (
        <FreeIconAction
          label={pending ? '从待拖拽区移出' : '加入待拖拽区'}
          onClick={(event) => {
            event.stopPropagation();
            onTogglePending(
              event.currentTarget.closest<HTMLElement>('[data-entry-path]'),
            );
          }}
          size="sm"
          tipDark={isOnMedia}
          tone={pending ? 'accent' : 'normal'}
        >
          <IconDragDrop size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );

    /**
     * 两种形态共用同一条操作条：整组按钮，或待拖拽模式下只剩的这一颗；表格档传 `bare` 去掉底片。
     * 底片的外观 / 内缩 / 折行归公共 `TileActionBar`，这里只决定按钮与形态。
     */
    const shell = (content: ReactNode) => (
      <TileActionBar bare={bare} className={cx(styles.actions, className)}>
        {content}
      </TileActionBar>
    );

    if (onlyPending) {
      return pendingAction === null ? null : shell(pendingAction);
    }

    /** 视频第一个动作：用外部播放器打开（图标就是播放器自己的图标） */
    const externalAction =
      isVideo && onOpenExternal !== undefined && externalApp !== undefined ? (
        <VideoOpenButton
          app={externalApp}
          name={entry.name}
          onOpen={onOpenExternal}
          tipDark={isOnMedia}
        />
      ) : null;

    return shell(
      <>
        {editorAction}
        {finderAction}
        {externalAction}
        {shelfAction}
        {isImage && onSetWallpaper ? (
          <FreeIconAction
            label="设为桌面墙纸"
            onClick={(event) => {
              event.stopPropagation();
              onSetWallpaper();
            }}
            size="sm"
            tipDark={isOnMedia}
          >
            <IconWallpaper size={ACTION_ICON_SIZE} />
          </FreeIconAction>
        ) : null}
        {isImage && onSetSiteBackground ? (
          <FreeIconAction
            label="设为网站背景"
            onClick={(event) => {
              event.stopPropagation();
              onSetSiteBackground();
            }}
            size="sm"
            tipDark={isOnMedia}
          >
            <IconBackground size={ACTION_ICON_SIZE} />
          </FreeIconAction>
        ) : null}
        {isFile ? (
          <AirDropButton
            label={`隔空投送 ${entry.name}`}
            targets={[{ path: entry.path }]}
            tipDark={isOnMedia}
          />
        ) : null}
        {pendingAction}
        {isApp || onEdit === undefined ? null : (
          <FreeIconAction
            label={`重命名${label}`}
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
            size="sm"
            tipDark={isOnMedia}
            tooltipLabel="重命名"
          >
            <IconPencil size={ACTION_ICON_SIZE} />
          </FreeIconAction>
        )}
        <FreeIconAction
          label={isApp ? '卸载应用' : `删除${label}`}
          onClick={(event) => {
            event.stopPropagation();
            onRequestDelete();
          }}
          size="sm"
          tipDark={isOnMedia}
          tone="danger"
          tooltipLabel={isApp ? '卸载' : '删除'}
        >
          <IconTrash size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      </>,
    );
  },
);

export default EntryTileActions;
