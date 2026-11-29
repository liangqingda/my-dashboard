/**
 * 视频设置面板：一个图标按钮 + 就近弹出的一档设置。
 *
 * 设置项按主题分组（播放 / 导出 / 快捷键，每组一块浅底色），与文件页设置面板同一套分组外观。
 * 可改的是 ← / → 与空格键的去向、快进后退的步长、悬停预览帧图的大小、截图存到哪；其余键位固定，
 * 这里整份列出来当作速查表（方向键与空格那两行随设置变），双列排、一屏看完。
 *
 * 打开期间弹窗会把整组快捷键收掉（见弹窗的 `shortcutsEnabled`），
 * 免得在输入框 / 分段控件里调值时顺手翻篇或快进。
 */

import { useState } from 'react';
import {
  Button,
  Group,
  Kbd,
  NumberInput,
  SegmentedControl,
  Slider,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';
import { getErrorMessage } from '@/utils/error';

import {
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

/** 空格键去向的两档 */
const SPACE_MODE_OPTIONS: { label: string; value: VideoSpaceMode }[] = [
  { label: '播放 / 暂停', value: 'play' },
  { label: '收进程序坞', value: 'close' },
];

/** 正在选截图目录：选择框开着时按钮转圈 */
type PickingTarget = 'capture';

const VideoSettingsPopover = ({
  arrowMode,
  captureDir,
  dockWindow = false,
  onArrowModeChange,
  onCaptureDirChange,
  onChangeOpened,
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

  /** 全部键位速查：方向键与空格两行随设置变，其余固定 */
  const spaceRow = {
    action: spaceMode === 'play' ? '播放 / 暂停' : '收进程序坞',
    keys: ['空格'],
  };

  /**
   * 「上一个 / 下一个」那一行：程序坞窗口没有方括号这套键（翻篇只走 ← / → 与 header 箭头），
   * 所以单列一行、只报方向键。
   */
  const navRow = (): { action: string; keys: readonly string[] } => {
    if (dockWindow) {
      return { action: '上一个 / 下一个窗口', keys: ['←', '→'] };
    }

    if (arrowMode === 'seek') {
      return { action: '上一个 / 下一个', keys: ['[', ']'] };
    }

    return { action: '上一个 / 下一个', keys: ['[', ']', '←', '→'] };
  };

  /** 方向键还在的时候才有一行「快进 / 后退」：程序坞窗口的方向键归条目，不列 */
  const seekRows: readonly { action: string; keys: readonly string[] }[] =
    arrowMode === 'seek' && !dockWindow
      ? [{ action: '快进 / 后退', keys: ['←', '→'] }]
      : [];

  const shortcutRows: readonly { action: string; keys: readonly string[] }[] = [
    spaceRow,
    navRow(),
    ...seekRows,
    { action: '截当前画面', keys: ['Enter'] },
    { action: '静音 / 取消静音', keys: ['M'] },
    { action: '全屏 / 退出全屏', keys: ['F'] },
    { action: '退出全屏 / 关闭弹窗', keys: ['Esc'] },
    { action: '删除当前视频', keys: ['Delete'] },
  ];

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
      notifications.show({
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
        className={styles.directoryPath}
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
      /* 弹层走 portal，拿不到弹窗高度：标准弹窗高 82dvh，封顶它的 80% ≈ 66dvh，超出在面板内部滚动 */
      maxHeight="min(66dvh, 620px)"
      offset={4}
      onChange={onChangeOpened}
      opened={opened}
      tipDark={tipDark}
      width={SETTINGS_PANEL_WIDTH}
      zIndex={zIndex}
    >
      <div className={styles.panel}>
        <FreePanelGroup title="播放">
          <FreePanelField label="快进 / 后退步长">
            <NumberInput
              allowDecimal={false}
              allowNegative={false}
              clampBehavior="blur"
              max={MAX_SEEK_STEP}
              min={MIN_SEEK_STEP}
              onChange={handleSeekStepChange}
              size="xs"
              step={1}
              suffix=" 秒"
              value={seekStep}
            />
          </FreePanelField>

          <FreePanelField label="悬停预览大小" wide>
            <Group gap="sm" wrap="nowrap">
              <Slider
                aria-label="悬停预览大小"
                classNames={{ label: cx(tipDark && styles.labelDark) }}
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

          <FreePanelField label="方向键">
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
        </FreePanelGroup>

        <FreePanelGroup title="截图">
          <FreePanelField label="存放位置" wide>
            {renderPathRow('capture', captureDir || '桌面（默认）')}
          </FreePanelField>
        </FreePanelGroup>

        <FreePanelGroup layout="stack" title="快捷键">
          <div className={styles.shortcuts}>
            {shortcutRows.map((row) => (
              <Group
                className={styles.shortcut}
                gap="sm"
                justify="space-between"
                key={row.action}
                wrap="nowrap"
              >
                <Text c="dimmed" className={styles.shortcutAction} size="xs" truncate>
                  {row.action}
                </Text>
                <Group gap={4} wrap="nowrap">
                  {row.keys.map((key) => (
                    <Kbd key={key} size="xs">
                      {key}
                    </Kbd>
                  ))}
                </Group>
              </Group>
            ))}
          </div>
        </FreePanelGroup>
      </div>
    </IconPopoverButton>
  );
};

export default VideoSettingsPopover;
