/**
 * 图片预览 header 的操作组：图片列表、裁剪与裁剪设置、编辑（重命名）、删除，
 * 最后一组是设为桌面墙纸 + 设为网站背景（两颗同为一组背景动作，排在删除右边）；
 * 进入裁剪后只剩取消 / 保存。
 *
 * 两层弹层的开合归这里持有（列表与设置互斥，开一层就收另一层），再向上报一个
 * 「有没有弹层开着」——弹窗据此让 header 恒可见、并决定遮罩点击的语义。
 * 裁剪写盘归弹窗（它持有图片节点），这里只负责入口与两颗按钮。
 */

import { useState } from 'react';
import {
  IconBackground,
  IconCheck,
  IconCrop,
  IconPencil,
  IconTrash,
  IconWallpaper,
  IconX,
} from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

import type { UseImageCropResult } from '../hooks/use-image-crop';
import ImageCropSettings from '../ImageCropSettings';
import ImageListMenu from '../ImageListMenu';
import type { ImageCropMode, ImagePreviewItem } from '../types';

/** 与 header 那排图标同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** header 操作组的入参 */
export type ImageHeaderActionsProps = {
  /** 当前图片 id（列表里高亮） */
  activeId: string;
  /** 当前目录的图片（列表内容与张数） */
  items: readonly ImagePreviewItem[];
  /** 列表点选 */
  onSelect: (id: string) => void;
  /** 有没有写盘实现：没有就不出裁剪与设置入口 */
  canCrop: boolean;
  /** 裁剪会话（入口状态与开始 / 取消） */
  crop: Pick<
    UseImageCropResult,
    'active' | 'cancel' | 'saving' | 'start' | 'supported'
  >;
  /** 当前保存方式 */
  cropMode: ImageCropMode;
  /** 改保存方式 */
  onCropModeChange: (mode: ImageCropMode) => void;
  /** 保存裁剪（真正编码与写盘在弹窗） */
  onSaveCrop: () => void;
  /** 编辑（重命名）这一张：与删除同一组，排在删除左边；不传则没有这颗按钮 */
  onRequestEdit?: () => void;
  /** 删除这一张：与编辑同一组；不传则没有这颗按钮 */
  onRequestDelete?: () => void;
  /** 设为桌面墙纸：排在删除右边，不传则没有这颗按钮 */
  onRequestWallpaper?: () => void;
  /** 设为网站背景：紧挨桌面墙纸右边，两面背景按钮自成一组、排在最右；不传则没有这颗按钮 */
  onRequestSiteBackground?: () => void;
  /** 弹层层级：程序坞窗口里抬到窗口之上 */
  popoverZIndex?: number;
  /** 任一弹层开合：弹窗据此让 header 恒可见 */
  onOverlayChange: (open: boolean) => void;
  /** tip 固定深底浅字 */
  tipDark?: boolean;
};

export const ImageHeaderActions = ({
  activeId,
  canCrop,
  crop,
  cropMode,
  items,
  onCropModeChange,
  onOverlayChange,
  onRequestDelete,
  onRequestEdit,
  onRequestSiteBackground,
  onRequestWallpaper,
  onSaveCrop,
  onSelect,
  popoverZIndex,
  tipDark = false,
}: ImageHeaderActionsProps) => {
  const [listOpen, setListOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  /** 两层弹层互斥：开一层就把另一层收掉，header 只该有一个「正在操作」的弹层 */
  const changeListOpen = (next: boolean) => {
    setListOpen(next);

    if (next) {
      setSettingsOpen(false);
    }

    onOverlayChange(next || settingsOpen);
  };

  const changeSettingsOpen = (next: boolean) => {
    setSettingsOpen(next);

    if (next) {
      setListOpen(false);
    }

    onOverlayChange(next || listOpen);
  };

  /** 进裁剪：能不能裁由入口的禁用态表达，这里只负责收掉弹层、开始会话 */
  const startCrop = () => {
    setListOpen(false);
    setSettingsOpen(false);
    onOverlayChange(false);
    crop.start();
  };

  if (crop.active) {
    return (
      <>
        <FreeIconAction
          disabled={crop.saving}
          label="取消裁剪（Esc）"
          onClick={crop.cancel}
          tipDark={tipDark}
        >
          <IconX size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
        <FreeIconAction
          label="保存裁剪（Enter）"
          loading={crop.saving}
          onClick={onSaveCrop}
          tipDark={tipDark}
          tone="accent"
        >
          <IconCheck size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
      </>
    );
  }

  return (
    <>
      <ImageListMenu
        activeId={activeId}
        items={items}
        onChangeOpened={changeListOpen}
        onSelect={onSelect}
        opened={listOpen}
        tipDark={tipDark}
        zIndex={popoverZIndex}
      />
      {canCrop ? (
        <>
          <FreeIconAction
            disabled={!crop.supported}
            label="裁剪这张图片"
            onClick={startCrop}
            tipDark={tipDark}
            tooltipLabel={
              crop.supported
                ? undefined
                : '只支持 PNG / JPEG / WebP，这张图片不能裁剪'
            }
          >
            <IconCrop size={ICON_SIZE} stroke={ICON_STROKE} />
          </FreeIconAction>
          <ImageCropSettings
            mode={cropMode}
            onChangeMode={onCropModeChange}
            onChangeOpened={changeSettingsOpen}
            opened={settingsOpen}
            tipDark={tipDark}
            zIndex={popoverZIndex}
          />
        </>
      ) : null}
      {onRequestEdit ? (
        <FreeIconAction
          label="重命名这张图片"
          onClick={onRequestEdit}
          tipDark={tipDark}
          tooltipLabel="重命名"
        >
          <IconPencil size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
      ) : null}
      {onRequestDelete ? (
        <FreeIconAction
          label="删除这张图片（Delete）"
          onClick={onRequestDelete}
          tipDark={tipDark}
          tone="danger"
        >
          <IconTrash size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
      ) : null}
      {onRequestWallpaper ? (
        <FreeIconAction
          label="设为桌面墙纸"
          onClick={onRequestWallpaper}
          tipDark={tipDark}
        >
          <IconWallpaper size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
      ) : null}
      {onRequestSiteBackground ? (
        <FreeIconAction
          label="设为网站背景"
          onClick={onRequestSiteBackground}
          tipDark={tipDark}
        >
          <IconBackground size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
      ) : null}
    </>
  );
};

export default ImageHeaderActions;
