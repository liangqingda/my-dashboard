/**
 * 瓦片右上角浮出的操作按钮组：文件夹 / 文件是重命名 + 删除（图片另加「设为桌面墙纸」
 * 与「设为网站背景」两颗），应用只有卸载一项。图片 / 视频的程序坞按钮只有一颗，按条目状态换去向：
 * 未收录是「收起到程序坞」，已收录换成「从程序坞移除」——对着同一条内容，「收起」已经没有事可做。
 * 用图标按钮（`sm` 档 + 16px 图标，与标题栏同档，压在缩略图上不必抢占视野），整组坐在一层固定深色底片上
 * （`--app-glass-chip-media` + `tipDark` 浅图标，不随主题与浓度变）：缩略图明暗不可控，固定深底浅字才能让按钮
 * 对任何照片都保持同一份对比。这层不挂 `backdrop-filter`——瓦片几百片，逐片一层模糊会把合成层
 * 按条目拖上去（`opacity: 0` 的模糊元素也建层），用描边 + 轻阴影顶替原来的分离感。
 * 按钮不挂悬停提示（`tooltip="none"`）：压在缩略图上，浮出的 tip 比按钮本身还抢眼，
 * 含义仍留在 `aria-label` 里给读屏。点击各自吞掉冒泡，避免触发瓦片本体的打开行为。
 * 显隐由瓦片外壳 hover 控制，本组件只负责按钮与定位排布（表格视图传自己的定位类，让按钮常态可见）。
 */

import { memo } from 'react';
import type { ReactNode } from 'react';
import {
  IconBackground,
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

const EntryTileActions = memo(
  ({
    docked = false,
    kind,
    onEdit,
    onMinimizeToDock,
    onRemoveFromDock,
    onRequestDelete,
    onSetSiteBackground,
    onSetWallpaper,
    className,
  }: EntryTileActionsProps) => {
    const label = ENTRY_KIND_LABELS[kind];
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
          tipDark
          tooltip="none"
        >
          <IconWindowOff size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );
    } else if (onMinimizeToDock) {
      dockAction = (
        <FreeIconAction
          label="收起到程序坞"
          onClick={(event) => {
            event.stopPropagation();
            onMinimizeToDock(
              event.currentTarget.closest<HTMLElement>('[data-entry-path]'),
            );
          }}
          size="sm"
          tipDark
          tooltip="none"
        >
          <IconWindowMinimize size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      );
    }

    return (
      <div className={cx(styles.actions, className)} data-tile-actions="true">
        {dockAction}
        {onSetWallpaper ? (
          <FreeIconAction
            label="设为桌面墙纸"
            onClick={(event) => {
              event.stopPropagation();
              onSetWallpaper();
            }}
            size="sm"
            tipDark
            tooltip="none"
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
            tipDark
            tooltip="none"
          >
            <IconBackground size={ACTION_ICON_SIZE} />
          </FreeIconAction>
        ) : null}
        {onEdit ? (
          <FreeIconAction
            label={`重命名${label}`}
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
            size="sm"
            tipDark
            tooltip="none"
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
          tipDark
          tone="danger"
          tooltip="none"
        >
          <IconTrash size={ACTION_ICON_SIZE} />
        </FreeIconAction>
      </div>
    );
  },
);

export default EntryTileActions;
