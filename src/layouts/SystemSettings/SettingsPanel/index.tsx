/**
 * 系统设置面板：外观（配色、毛玻璃浓度与网站背景）、
 * 置物架（切换动效、切换范围、分组展开与视频缓存上限）、弹窗（预览续读 / 续播）、
 * 预览（Markdown / 图片 / 视频打开即全屏）、全站快捷键速查。
 *
 * 字段外观与分组走 `FreePanelGroup` / `FreePanelField`，这里只排字段与取值范围；
 * 「网站背景」这一项只给入口（打开背景选择弹窗）与「恢复背景」，选哪张归弹窗。
 * 快捷键是只读速查：键位与文案来自 `@/utils/global-shortcuts`，布局层的监听也读那一份。
 */

import {
  Button,
  Group,
  NumberInput,
  SegmentedControl,
  Slider,
  Stack,
  Switch,
} from '@mantine/core';
import { IconRestore, IconWallpaper } from '@tabler/icons-react';

import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import FreeShortcutList from '@/components/panels/FreeShortcutList';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import {
  SHELF_VIDEO_LIMIT_MAX,
  SHELF_VIDEO_LIMIT_MIN,
  GLASS_STRENGTH_MAX,
  GLASS_STRENGTH_MIN,
} from '@/settings/constants';
import type {
  ColorSchemePreference,
  ShelfStepScope,
  ResumeScope,
  SwitchMotionMode,
} from '@/settings/types';
import { GLOBAL_SHORTCUTS } from '@/utils/global-shortcuts';

import { baseNameOfPath } from '@/pages/Files/utils/files';

import {
  COLOR_SCHEME_OPTIONS,
  SHELF_GROUP_ACCORDION_OPTIONS,
  SHELF_STEP_SCOPE_OPTIONS,
  GLASS_STRENGTH_STEP,
  PLAYBACK_RESUME_OPTIONS,
  READING_RESUME_OPTIONS,
  RESUME_SCOPE_OPTIONS,
  SWITCH_MOTION_OPTIONS,
} from '../constants';

import type { SettingsPanelProps } from './types';

import styles from './index.scss';

/** 与顶栏图标同一档线宽 */
const ICON_STROKE = 1.9;

const SettingsPanel = ({
  onChange,
  onOpenBackgroundPicker,
  onRestoreWallpaper,
  settings,
}: SettingsPanelProps) => {
  const wallpaperName =
    settings.wallpaper === null ? '未设置' : baseNameOfPath(settings.wallpaper);

  /**
   * 视频缓存上限：只收数字，落值前夹成 1–4 的整数（清空、只敲了个负号这类半途输入先不写，
   * 由 `clampBehavior="blur"` 在失焦时收回范围里）。
   */
  const handleVideoLimitChange = (value: string | number) => {
    if (typeof value !== 'number') {
      return;
    }

    onChange({
      shelfVideoLimit: Math.min(
        SHELF_VIDEO_LIMIT_MAX,
        Math.max(SHELF_VIDEO_LIMIT_MIN, Math.round(value)),
      ),
    });
  };

  return (
    <FreePanelBody>
      <Stack gap="sm">
      <FreePanelGroup title="外观">
        {/* 配色放第一项：换主题是整站最显眼的变化，进面板第一眼就能找到 */}
        <FreePanelField label="主题" wide>
          <SegmentedControl
            data={COLOR_SCHEME_OPTIONS}
            fullWidth
            onChange={(value) =>
              onChange({ colorScheme: value as ColorSchemePreference })
            }
            size="xs"
            value={settings.colorScheme}
          />
        </FreePanelField>
        <FreePanelField
          label="毛玻璃浓度"
          value={`${settings.glassStrength}%`}
          wide
        >
          {/* 数值只在标题行里给：气泡一拖就浮出来会挡手，这里彻底关掉 */}
          <Slider
            aria-label="毛玻璃浓度"
            label={null}
            max={GLASS_STRENGTH_MAX}
            min={GLASS_STRENGTH_MIN}
            onChange={(value) => onChange({ glassStrength: value })}
            size="xs"
            step={GLASS_STRENGTH_STEP}
            value={settings.glassStrength}
          />
        </FreePanelField>
        <FreePanelField label="背景图" wide>
          <Group gap={8} wrap="nowrap">
            <Button
              className={styles.actionButton}
              leftSection={<IconWallpaper size={14} stroke={ICON_STROKE} />}
              onClick={onOpenBackgroundPicker}
              size="xs"
              variant="default"
            >
              选择背景
            </Button>
            {/* 只在设了背景时出现：没设时「恢复」没有对象，按钮留着只会让人以为点错了 */}
            {settings.wallpaper === null ? null : (
              <Button
                className={styles.actionButton}
                leftSection={<IconRestore size={14} stroke={ICON_STROKE} />}
                onClick={onRestoreWallpaper}
                size="xs"
                variant="default"
              >
                恢复背景
              </Button>
            )}
          </Group>
          <FreeTruncatedText
            className={styles.wallpaperName}
            text={`当前：${wallpaperName}`}
          />
        </FreePanelField>
      </FreePanelGroup>

      {/*
       * 两行两列，一行装一对：分组容器是 flex-wrap 的，560 宽下三个 148 基准的字段
       * 会被排进同一行，想固定两列就得自己圈一行（`styles.fieldPair`）。
       * 第一对是「怎么换」：动效与范围；第二对是「页面怎么摊开、留几份视频」。
       */}
      <FreePanelGroup title="置物架">
        <div className={styles.fieldPair}>
          <FreePanelField label="切换动效">
            <SegmentedControl
              data={SWITCH_MOTION_OPTIONS}
              fullWidth
              onChange={(value) =>
                onChange({ switchMotion: value as SwitchMotionMode })
              }
              size="xs"
              value={settings.switchMotion}
            />
          </FreePanelField>
          {/* 上一个 / 下一个切哪份格子：架窗的箭头、方向键、方括号与 ⌘← / ⌘→ 全受这一项控制 */}
          <FreePanelField label="切换范围">
            <SegmentedControl
              data={SHELF_STEP_SCOPE_OPTIONS}
              fullWidth
              onChange={(value) =>
                onChange({ shelfStepScope: value as ShelfStepScope })
              }
              size="xs"
              value={settings.shelfStepScope}
            />
          </FreePanelField>
        </div>
        <div className={styles.fieldPair}>
          {/* 置物架页的分组交互：打开一组时是否收起其它组（那一页默认只展开第一组） */}
          <FreePanelField label="分组展开">
            <SegmentedControl
              data={SHELF_GROUP_ACCORDION_OPTIONS}
              fullWidth
              onChange={(value) =>
                onChange({ shelfGroupAccordion: value === 'on' })
              }
              size="xs"
              value={settings.shelfGroupAccordion ? 'on' : 'off'}
            />
          </FreePanelField>
          {/* 选几个就留几个：架里的视频图标格位与停泊保活份数是同一个数 */}
          <FreePanelField compact label="视频缓存上限">
            <NumberInput
              allowDecimal={false}
              allowNegative={false}
              clampBehavior="blur"
              classNames={{ input: styles.limitInput }}
              max={SHELF_VIDEO_LIMIT_MAX}
              min={SHELF_VIDEO_LIMIT_MIN}
              onChange={handleVideoLimitChange}
              size="xs"
              step={1}
              value={settings.shelfVideoLimit}
            />
          </FreePanelField>
        </div>
      </FreePanelGroup>

      <FreePanelGroup title="弹窗">
        <FreePanelField label="Markdown 预览">
          <SegmentedControl
            data={READING_RESUME_OPTIONS}
            fullWidth
            onChange={(value) => onChange({ resumeReading: value === 'on' })}
            size="xs"
            value={settings.resumeReading ? 'on' : 'off'}
          />
        </FreePanelField>
        <FreePanelField label="视频预览">
          <SegmentedControl
            data={PLAYBACK_RESUME_OPTIONS}
            fullWidth
            onChange={(value) => onChange({ resumePlayback: value === 'on' })}
            size="xs"
            value={settings.resumePlayback ? 'on' : 'off'}
          />
        </FreePanelField>
        <FreePanelField label="作用范围" wide>
          <SegmentedControl
            data={RESUME_SCOPE_OPTIONS}
            fullWidth
            onChange={(value) =>
              onChange({ resumeScope: value as ResumeScope })
            }
            size="xs"
            value={settings.resumeScope}
          />
        </FreePanelField>
      </FreePanelGroup>

      <FreePanelGroup title="预览">
        <FreePanelField label="Markdown">
          <Switch
            checked={settings.markdownFullscreen}
            label="打开即全屏"
            onChange={(event) =>
              onChange({ markdownFullscreen: event.currentTarget.checked })
            }
            size="xs"
          />
        </FreePanelField>
        <FreePanelField label="图片">
          <Switch
            checked={settings.imageFullscreen}
            label="打开即全屏"
            onChange={(event) =>
              onChange({ imageFullscreen: event.currentTarget.checked })
            }
            size="xs"
          />
        </FreePanelField>
        <FreePanelField label="视频">
          <Switch
            checked={settings.videoFullscreen}
            label="打开即全屏"
            onChange={(event) =>
              onChange({ videoFullscreen: event.currentTarget.checked })
            }
            size="xs"
          />
        </FreePanelField>
      </FreePanelGroup>

      {/* 只读速查：弹窗内的键位归各自弹窗，这里只列全站都生效的那几条 */}
      <FreePanelGroup layout="stack" title="快捷键">
        <FreeShortcutList columns={1} rows={GLOBAL_SHORTCUTS} />
      </FreePanelGroup>
      </Stack>
    </FreePanelBody>
  );
};

export default SettingsPanel;
