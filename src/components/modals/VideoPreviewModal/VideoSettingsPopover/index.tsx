/**
 * 视频设置面板：一个图标按钮 + 就近弹出的一档设置。
 *
 * 设置项按主题分组（播放 / 截图 / 快捷键，每组一块浅底色），与文件页设置面板同一套分组外观。
 * 可改的是 ← / → 与空格键的去向、快进后退的步长、进度条悬停是否出帧预览与帧图大小、
 * 截图存到哪、截图后是否显示这一张、是否自动收进置物架、进架前毛玻璃卡片的初始大小；
 * 其余键位固定，这里整份列出来当作速查表（空格一行随设置变、方向键一行随窗种类变），
 * 双列排、一屏看完。
 *
 * 置物架恢复窗里「方向键」不在设置里出现：那扇窗的 ← / → 播放中或全屏时是快进 / 后退，
 * 暂停时切置物架窗口（`[` / `]` 与 `⌘←` / `⌘→` 任何时候都能切）；键位速查照实列这几行。
 *
 * 打开期间弹窗会把整组快捷键收掉（见弹窗的 `shortcutsEnabled`），
 * 免得在输入框 / 分段控件里调值时顺手翻篇或快进。
 */

import { useState } from 'react';
import {
  Button,
  Group,
  NumberInput,
  SegmentedControl,
  Slider,
  Switch,
  Text,
} from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import FreeShortcutList from '@/components/panels/FreeShortcutList';
import type { ShortcutRow } from '@/components/panels/FreeShortcutList/types';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import {
  CAPTURE_CARD_SCALES,
  MAX_PREVIEW_SCALE,
  MAX_SEEK_STEP,
  MIN_PREVIEW_SCALE,
  MIN_SEEK_STEP,
  PREVIEW_SCALE_STEP,
  SETTINGS_PANEL_WIDTH,
  type VideoArrowMode,
  type VideoSpaceMode,
} from '../constants';

import type { VideoSettingsPopoverProps } from './types';

import styles from './index.scss';

/** 与弹窗 header 那排图标同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** 方向键去向的两档 */
const ARROW_MODE_OPTIONS: { label: string; value: VideoArrowMode }[] = [
  { label: '快进 / 后退', value: 'seek' },
  { label: '切换上下条', value: 'nav' },
];

/** 空格键去向的三档 */
const SPACE_MODE_OPTIONS: { label: string; value: VideoSpaceMode }[] = [
  { label: '播放 / 暂停', value: 'play' },
  { label: '收进置物架', value: 'shelf' },
  { label: '关闭弹窗', value: 'quit' },
];

/** 进架卡片初始大小的三档（占播放器内容区的比例） */
const CAPTURE_CARD_SCALE_OPTIONS: { label: string; value: string }[] =
  CAPTURE_CARD_SCALES.map((scale) => ({
    label: `${scale}%`,
    value: String(scale),
  }));

/** 快捷键速查里「空格」那一行的文案：与分段控件的标签同一套 */
const SPACE_ACTION_LABEL: Record<VideoSpaceMode, string> = {
  shelf: '收进置物架',
  play: '播放 / 暂停',
  quit: '关闭弹窗',
};

/** 正在选截图目录：选择框开着时按钮转圈 */
type PickingTarget = 'capture';

const VideoSettingsPopover = ({
  arrowMode,
  captureCardScale,
  captureDir,
  capturePreview,
  captureToShelf,
  shelfWindow = false,
  hoverPreview,
  onArrowModeChange,
  onCaptureCardScaleChange,
  onCaptureDirChange,
  onCapturePreviewChange,
  onCaptureToShelfChange,
  onChangeOpened,
  onHoverPreviewChange,
  onPickDir,
  onPreviewScaleChange,
  onSeekStepChange,
  onSpaceModeChange,
  opened,
  previewScale,
  seekStep,
  spaceMode,
  tipDark = false,
  zIndex,
}: VideoSettingsPopoverProps) => {
  /** 目录选择框打开中：按钮转圈并禁用，避免连点弹出两个系统框 */
  const [picking, setPicking] = useState<PickingTarget | null>(null);

  /** 全部键位速查：空格一行随设置变，方向键一行随窗种类变，其余固定 */
  const spaceRow: ShortcutRow = {
    action: SPACE_ACTION_LABEL[spaceMode],
    keys: ['空格'],
  };

  /**
   * 置物架窗口的键位：`←` / `→` 只在播放中或全屏时快进 / 后退，暂停时切架窗口
   * （`⌘←` / `⌘→` 任何时候都能切），方括号不翻内容、与它们同一条路切架窗口，
   * 所以这里只列这一份。
   */
  const shelfRows: readonly ShortcutRow[] = [
    spaceRow,
    { action: '快进 / 后退（播放中 / 全屏）', keys: ['←', '→'] },
    { action: '切换置物架窗口（暂停时）', keys: ['←', '→'] },
    { action: '切换置物架窗口', keys: ['[', ']', '⌘←', '⌘→'] },
    { action: '开合选集列表', keys: ['L'] },
    { action: '截当前画面', keys: ['Enter'] },
    { action: '静音 / 取消静音', keys: ['M'] },
    { action: '全屏 / 退出全屏', keys: ['F'] },
    { action: '退出全屏 / 收回置物架', keys: ['Esc'] },
    { action: '删除当前视频', keys: ['Delete'] },
  ];

  const seekRow: readonly ShortcutRow[] =
    arrowMode === 'seek'
      ? [{ action: '快进 / 后退', keys: ['←', '→'] }]
      : [];

  /**
   * 页面窗的键位：方向键去向按设置——`seek` 时翻篇只剩方括号，
   * `nav` 时方括号与方向键都翻篇，「快进 / 后退」那一行整行不出现。
   */
  const pageRows: readonly ShortcutRow[] = [
    spaceRow,
    {
      action: '上一个 / 下一个',
      keys: arrowMode === 'seek' ? ['[', ']'] : ['[', ']', '←', '→'],
    },
    ...seekRow,
    { action: '开合选集列表', keys: ['L'] },
    { action: '截当前画面', keys: ['Enter'] },
    { action: '静音 / 取消静音', keys: ['M'] },
    { action: '全屏 / 退出全屏', keys: ['F'] },
    { action: '退出全屏 / 关闭弹窗', keys: ['Esc'] },
    { action: '删除当前视频', keys: ['Delete'] },
  ];

  const shortcutRows = shelfWindow ? shelfRows : pageRows;

  /** 步长输入：清空 / 非数字时保持原值，避免输入过程中被夹成下限 */
  const handleSeekStepChange = (value: number | string) => {
    const parsed = typeof value === 'number' ? value : Number.parseInt(value, 10);

    if (Number.isFinite(parsed)) {
      onSeekStepChange(parsed);
    }
  };

  /**
   * 选截图目录：用户取消就什么都不改；失败给一条通知，别静默关掉选择框。
   */
  const handlePickDir = async (target: PickingTarget) => {
    if (onPickDir === undefined) {
      return;
    }

    setPicking(target);

    try {
      const dir = await onPickDir();

      if (dir !== null) {
        onCaptureDirChange(dir);
      }
    } catch (error) {
      notify({
        autoClose: false,
        color: 'red',
        message: getErrorMessage(error, '选择目录失败，请稍后重试'),
        title: '选择目录失败',
      });
    } finally {
      setPicking(null);
    }
  };

  /** 一行「路径 + 选择目录」：路径占满剩余宽度，放不下时省略、hover 看全 */
  const renderPathRow = (target: PickingTarget, dir: string) => (
    <Group gap="xs" justify="space-between" wrap="nowrap">
      <FreeTruncatedText
        className={styles.dirPath}
        inline
        text={dir}
        tipDark={tipDark}
      />
      {onPickDir ? (
        <Button
          disabled={picking !== null}
          loading={picking === target}
          onClick={() => void handlePickDir(target)}
          size="compact-xs"
          variant="default"
        >
          选择目录
        </Button>
      ) : null}
    </Group>
  );

  return (
    <IconPopoverButton
      active={opened}
      hint="视频设置"
      icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
      label="视频设置"
      /* 弹层走 portal，拿不到弹窗高度：封顶约可用高度的 80%（≈66dvh），超出在面板内部滚动 */
      maxHeight="min(66dvh, 620px)"
      offset={4}
      onChange={onChangeOpened}
      opened={opened}
      tipDark={tipDark}
      width={SETTINGS_PANEL_WIDTH}
      zIndex={zIndex}
    >
      <FreePanelBody>
        <div className={styles.panel}>
          <FreePanelGroup title="播放">
          <FreePanelField compact label="快进 / 后退步长">
            <NumberInput
              allowDecimal={false}
              allowNegative={false}
              clampBehavior="blur"
              className={styles.stepInput}
              max={MAX_SEEK_STEP}
              min={MIN_SEEK_STEP}
              onChange={handleSeekStepChange}
              size="xs"
              step={1}
              suffix=" 秒"
              value={seekStep}
            />
          </FreePanelField>

          <FreePanelField label="空格键">
            <SegmentedControl
              data={SPACE_MODE_OPTIONS}
              fullWidth
              onChange={(value) => {
                const next = SPACE_MODE_OPTIONS.find(
                  (option) => option.value === value,
                );

                if (next !== undefined) {
                  onSpaceModeChange(next.value);
                }
              }}
              size="xs"
              value={spaceMode}
            />
          </FreePanelField>

          {/* 置物架窗口的 ← / → 按播放 / 全屏与否自动换去向，不提供去向选项；步长仍可调 */}
          {shelfWindow ? null : (
            <FreePanelField compact label="方向键">
              <SegmentedControl
                data={ARROW_MODE_OPTIONS}
                fullWidth
                onChange={(value) => {
                  const next = ARROW_MODE_OPTIONS.find(
                    (option) => option.value === value,
                  );

                  if (next !== undefined) {
                    onArrowModeChange(next.value);
                  }
                }}
                size="xs"
                value={arrowMode}
              />
            </FreePanelField>
          )}

          <FreePanelField compact label="进度条悬停">
            <Switch
              aria-label="进度条悬停时显示帧预览图"
              checked={hoverPreview}
              onChange={(event) =>
                onHoverPreviewChange(event.currentTarget.checked)
              }
              size="xs"
            />
          </FreePanelField>

          <FreePanelField label="悬停预览大小">
            <Group gap="sm" wrap="nowrap">
              <Slider
                aria-label="悬停预览大小"
                classNames={{ label: cx(tipDark && styles.labelDark) }}
                disabled={!hoverPreview}
                flex={1}
                label={(value) => `${value}%`}
                max={MAX_PREVIEW_SCALE}
                min={MIN_PREVIEW_SCALE}
                onChange={onPreviewScaleChange}
                step={PREVIEW_SCALE_STEP}
                value={previewScale}
              />
              <Text c="dimmed" className={styles.previewScaleValue} size="xs">
                {previewScale}%
              </Text>
            </Group>
          </FreePanelField>
        </FreePanelGroup>

        <FreePanelGroup title="截图">
          {/* 关掉后截图只写盘：不摆居中卡片、不飞进置物架，只在通知里报一句存到哪 */}
          <FreePanelField compact label="显示截图">
            <Switch
              aria-label="截图后显示这一张"
              checked={capturePreview}
              onChange={(event) =>
                onCapturePreviewChange(event.currentTarget.checked)
              }
              size="xs"
            />
          </FreePanelField>

          <FreePanelField compact label="加入置物架">
            <Switch
              aria-label="截图后自动收进置物架"
              checked={captureToShelf}
              onChange={(event) =>
                onCaptureToShelfChange(event.currentTarget.checked)
              }
              size="xs"
            />
          </FreePanelField>

          <FreePanelField label="进架大小">
            <SegmentedControl
              data={CAPTURE_CARD_SCALE_OPTIONS}
              fullWidth
              onChange={(value) => {
                const next = CAPTURE_CARD_SCALES.find(
                  (scale) => String(scale) === value,
                );

                if (next !== undefined) {
                  onCaptureCardScaleChange(next);
                }
              }}
              size="xs"
              value={String(captureCardScale)}
            />
          </FreePanelField>

          <FreePanelField label="存放位置" wide>
            {renderPathRow('capture', captureDir || '桌面（默认）')}
          </FreePanelField>
        </FreePanelGroup>

        <FreePanelGroup layout="stack" title="快捷键">
          <FreeShortcutList rows={shortcutRows} />
        </FreePanelGroup>
        </div>
      </FreePanelBody>
    </IconPopoverButton>
  );
};

export default VideoSettingsPopover;
