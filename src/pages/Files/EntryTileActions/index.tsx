/**
 * 瓦片右上角浮出的操作按钮组：文件夹 / 文件是重命名 + 删除（图片另加「设为桌面墙纸」
 * 与「设为网站背景」两颗），应用只有卸载一项；文件夹 / 文件另有一颗「加入 / 移出待拖拽区」。
 * 图片 / 视频的程序坞按钮只有一颗，按条目状态换去向：
 * 未收录是「加入程序坞」，已收录换成「从程序坞移除」——对着同一条内容，「加入」已经没有事可做。
 * 用图标按钮（`sm` 档 + 16px 图标，与标题栏同档，压在缩略图上不必抢占视野）。
 * 瓦片形态整组坐在一层半透明深底片上（`--app-glass-chip-media` + `tipDark` 浅图标，不随主题与浓度变）：
 * 缩略图明暗不可控，深底浅字才能让按钮对任何照片都保持同一份对比——但它只是「可读」的底，
 * 不到压一块黑的程度。这层不挂 `backdrop-filter`——瓦片几百片，逐片一层模糊会把合成层按条目拖上去（
 * `opacity: 0` 的模糊元素也建层），用描边 + 轻阴影顶替原来的分离感。
 * `bare` 是表格形态：底片只服务缩略图这种明暗不可控的背景，表格行内不需要，传 `bare` 后按钮裸排，
 * 对齐与组内间距交给 `FreeTable` 的操作列组件。
 * 按钮挂一句极短的悬停提示（`tooltipLabel`，如「重命名」「删除」）：图标小、又压在缩略图上，
 * 光看图猜不出是哪一项；完整含义仍留在 `aria-label` 给读屏。点击各自吞掉冒泡，
 * 避免触发瓦片本体的打开行为。
 * 显隐由瓦片外壳 hover 控制，本组件只负责按钮与定位排布（表格视图传 `bare` + 自己的定位类，让按钮常态可见）。
 */

import { memo } from 'react';
import type { ReactNode } from 'react';
import {
  IconBackground,
  IconDragDrop,
  IconPencil,
  IconTrash,
  IconWallpaper,
  IconWindowMinimize,
  IconWindowOff,
} from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import { cx } from '@/utils/cx';

import { ENTRY_KIND_LABELS } from '../constants';

import type { EntryTileActionsProps } from './types';

import styles from './index.scss';

/** 浮层按钮里的图标尺寸：跟着 `sm` 档按钮走 */
const ACTION_ICON_SIZE = 16;

/**
 * 飞入程序坞的起点：网格里整张瓦片就是起点；表格里整行是 `<tr>`，拷成固定定位的浮块会散架，
 * 行内名称格带 `data-dock-source`，改从那一块起飞。
 */
const dockSourceOf = (el: HTMLElement): HTMLElement | null => {
  const entry = el.closest<HTMLElement>('[data-entry-path]');

  return entry?.querySelector<HTMLElement>('[data-dock-source]') ?? entry;
};

const EntryTileActions = memo(
  ({
    bare = false,
    docked = false,
    kind,
    onEdit,
    onMinimizeToDock,
    onRemoveFromDock,
    onRequestDelete,
    onSetSiteBackground,
    onSetWallpaper,
    onTogglePending,
    onlyPending = false,
    pending = false,
    className,
  }: EntryTileActionsProps) => {
    const label = ENTRY_KIND_LABELS[kind];
    /** 瓦片压在缩略图上用媒体浅字档；表格裸排走普通自适应色，不固定浅字 */
    const onMedia = !bare;
    /** 程序坞那颗按钮：已收录就换去向（移除），未收录才是收进去；两者都不给就不画 */
    let dockAction: ReactNode = null;

    if (docked && onRemoveFromDock) {
      dockAction = (
        <FreeIconAction
          label="从程序坞移除"
          onClick={(event) => {
            event.stopPropagation();
            onRemoveFromDock();
          }}
          size="sm"
          tipDark={onMedia}
        >
          <IconWindowOff size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );
    } else if (onMinimizeToDock) {
      dockAction = (
        <FreeIconAction
          label="加入程序坞"
          onClick={(event) => {
            event.stopPropagation();
            onMinimizeToDock(dockSourceOf(event.currentTarget));
          }}
          size="sm"
          tipDark={onMedia}
        >
          <IconWindowMinimize size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );
    }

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
          tipDark={onMedia}
          tone={pending ? 'accent' : 'normal'}
        >
          <IconDragDrop size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );

    /** 两种形态共用同一块底片：整组按钮，或待拖拽模式下只剩的这一颗；表格档去掉底片 */
    const shell = (content: ReactNode) => (
      <div
        className={cx(
          styles.actions,
          bare && styles.bare,
          className,
        )}
        data-tile-actions="true"
      >
        {content}
      </div>
    );

    if (onlyPending) {
      return pendingAction === null ? null : shell(pendingAction);
    }

    return shell(
      <>
        {dockAction}
        {onSetWallpaper ? (
          <FreeIconAction
            label="设为桌面墙纸"
            onClick={(event) => {
              event.stopPropagation();
              onSetWallpaper();
            }}
            size="sm"
            tipDark={onMedia}
          >
            <IconWallpaper size={ACTION_ICON_SIZE} />
          </FreeIconAction>
        ) : null}
        {onSetSiteBackground ? (
          <FreeIconAction
            label="设为网站背景"
            onClick={(event) => {
              event.stopPropagation();
              onSetSiteBackground();
            }}
            size="sm"
            tipDark={onMedia}
          >
            <IconBackground size={ACTION_ICON_SIZE} />
          </FreeIconAction>
        ) : null}
        {pendingAction}
        {onEdit ? (
          <FreeIconAction
            label={`重命名${label}`}
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
            size="sm"
            tipDark={onMedia}
            tooltipLabel="重命名"
          >
            <IconPencil size={ACTION_ICON_SIZE} />
          </FreeIconAction>
        ) : null}
        <FreeIconAction
          label={kind === 'app' ? '卸载应用' : `删除${label}`}
          onClick={(event) => {
            event.stopPropagation();
            onRequestDelete();
          }}
          size="sm"
          tipDark={onMedia}
          tone="danger"
          tooltipLabel={kind === 'app' ? '卸载' : '删除'}
        >
          <IconTrash size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      </>,
    );
  },
);

export default EntryTileActions;
