/**
 * 图片预览 header 的主操作组：图片列表、裁剪与裁剪设置；进入裁剪后只剩取消 / 保存。
 * 编辑 + 删除自成一组（`ImageEntryActions`）、背景两颗自成一组（`ImageBackgroundActions`），
 * 都由弹窗排在主组右边、组间画竖线——所以这里只管「看哪些图、裁这一张」。
 *
 * 两层弹层的开合归这里持有（列表与设置互斥，开一层就收另一层），再向上报一个
 * 「有没有弹层开着」——弹窗据此让 header 恒可见、并决定遮罩点击的语义。
 * 裁剪写盘归弹窗（它持有图片节点），这里只负责入口与两颗按钮。
 */

import { useState } from 'react';
import {
  IconCheck,
  IconCrop,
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
  /** `copy` 模式的另存父目录；空串表示回落源文件同级 */
  cropDir: string;
  /** 改保存方式 */
  onCropModeChange: (mode: ImageCropMode) => void;
  /** 改另存父目录；空串表示恢复默认 */
  onCropDirChange: (dir: string) => void;
  /** 调系统目录选择框选另存父目录；取消返回 null */
  onPickCropDir?: () => Promise<string | null>;
  /** 保存裁剪（真正编码与写盘在弹窗） */
  onSaveCrop: () => void;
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
  cropDir,
  cropMode,
  onCropDirChange,
  onCropModeChange,
  onOverlayChange,
  onPickCropDir,
  onSaveCrop,
  onSelect,
  popoverZIndex,
  tipDark = false,
  items,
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
            cropDir={cropDir}
            mode={cropMode}
            onChangeCropDir={onCropDirChange}
            onChangeMode={onCropModeChange}
            onChangeOpened={changeSettingsOpen}
            onPickDir={onPickCropDir}
            opened={settingsOpen}
            tipDark={tipDark}
            zIndex={popoverZIndex}
          />
        </>
      ) : null}
    </>
  );
};

export default ImageHeaderActions;
